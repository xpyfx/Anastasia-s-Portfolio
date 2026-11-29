import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,80}$/;

function parseDriveConfirmUrl(html: string, fileId: string): string | null {
  const actionMatch = html.match(/action="([^"]+)"/i);
  const confirmMatch = html.match(/name="confirm"\s+value="([^"]*)"/i);
  const uuidMatch = html.match(/name="uuid"\s+value="([^"]*)"/i);
  const idMatch = html.match(/name="id"\s+value="([^"]*)"/i);
  const exportMatch = html.match(/name="export"\s+value="([^"]*)"/i);
  const atMatch = html.match(/name="at"\s+value="([^"]*)"/i);

  if (!actionMatch?.[1] && !confirmMatch?.[1]) {
    return null;
  }

  const base = (actionMatch?.[1] || 'https://drive.usercontent.google.com/download').replace(
    /&amp;/g,
    '&'
  );
  const url = new URL(base);
  url.searchParams.set('id', idMatch?.[1] || fileId);
  url.searchParams.set('export', exportMatch?.[1] || 'download');
  if (confirmMatch?.[1]) url.searchParams.set('confirm', confirmMatch[1]);
  if (uuidMatch?.[1]) url.searchParams.set('uuid', uuidMatch[1]);
  if (atMatch?.[1]) url.searchParams.set('at', atMatch[1]);
  return url.toString();
}

async function fetchDriveVideoStream(fileId: string, rangeHeader?: string) {
  const baseHeaders: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  };
  if (rangeHeader) {
    baseHeaders.Range = rangeHeader;
  }

  const primaryUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  let upstream = await fetch(primaryUrl, {
    method: 'GET',
    headers: baseHeaders,
    redirect: 'follow',
  });

  const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
  if (upstream.ok && ctype.includes('text/html')) {
    const html = (await upstream.text()).slice(0, 65_536);
    const confirmedUrl = parseDriveConfirmUrl(html, fileId);
    if (confirmedUrl) {
      upstream = await fetch(confirmedUrl, {
        method: 'GET',
        headers: baseHeaders,
        redirect: 'follow',
      });
    } else {
      return null;
    }
  }

  const finalType = (upstream.headers.get('content-type') || '').toLowerCase();
  if (!upstream.ok || !upstream.body || finalType.includes('text/html')) {
    return null;
  }

  return upstream;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  // Streams publicly shared Google Drive video files with HTTP Range support
  // so <video autoplay muted loop playsinline> can play them natively without
  // Drive's /preview iframe chrome or cropping.
  app.get('/api/drive-video/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '');
    if (!DRIVE_ID_RE.test(rawId)) {
      res.status(400).json({ error: 'Invalid Google Drive file ID' });
      return;
    }

    try {
      const rangeHeader =
        typeof req.headers.range === 'string' ? req.headers.range : undefined;
      const upstream = await fetchDriveVideoStream(rawId, rangeHeader);
      if (!upstream || !upstream.body) {
        res.status(404).json({
          error: 'Google Drive video unavailable or requires public link sharing',
        });
        return;
      }

      const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
      const contentType = upstreamType.startsWith('video/')
        ? upstreamType
        : 'video/mp4';

      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Accept-Ranges',
        upstream.headers.get('accept-ranges') || 'bytes'
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');

      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);

      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);

      const nodeStream = Readable.fromWeb(upstream.body as never);
      req.on('close', () => {
        nodeStream.destroy();
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Failed to proxy Google Drive video' });
      }
    }
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
