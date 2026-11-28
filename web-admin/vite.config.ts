import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

function promotionsSyncPlugin(): Plugin {
  return {
    name: 'promotions-sync-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Hỗ trợ CORS cho Mobile App (Expo Go / Emulator / Browser)
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        const url = req.url ? req.url.split('?')[0] : '';

        if (url === '/api/sync-promotions') {
          const webAdminPromotionsPath = path.resolve(__dirname, 'src/data/promotions.json');
          const mobileAppPromotionsPath = path.resolve(__dirname, '../mobile-app/src/data/promotions.json');

          // GET: Trả về danh sách khuyến mãi đang lưu trong file JSON
          if (req.method === 'GET') {
            try {
              if (fs.existsSync(webAdminPromotionsPath)) {
                const data = fs.readFileSync(webAdminPromotionsPath, 'utf-8');
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.statusCode = 200;
                res.end(data);
                return;
              }
            } catch (err) {
              console.error('[PromotionsSync] Lỗi đọc file:', err);
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify([]));
            return;
          }

          // POST: Nhận danh sách khuyến mãi mới / thứ tự mới từ Web Admin, ghi đè vào cả 2 file
          if (req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
            });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body);
                const vouchers = Array.isArray(parsed) ? parsed : parsed.vouchers || [];
                const jsonStr = JSON.stringify(vouchers, null, 2);

                // Ghi vào web-admin/src/data/promotions.json
                fs.mkdirSync(path.dirname(webAdminPromotionsPath), { recursive: true });
                fs.writeFileSync(webAdminPromotionsPath, jsonStr, 'utf-8');

                // Đồng bộ sang mobile-app/src/data/promotions.json
                try {
                  fs.mkdirSync(path.dirname(mobileAppPromotionsPath), { recursive: true });
                  fs.writeFileSync(mobileAppPromotionsPath, jsonStr, 'utf-8');
                } catch (mErr) {
                  console.warn('[PromotionsSync] Không thể ghi sang mobile-app:', mErr);
                }

                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true, count: vouchers.length }));
              } catch (err: any) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ success: false, error: err?.message }));
              }
            });
            return;
          }
        }

        if (url === '/api/sync-banners') {
          const webAdminBannersPath = path.resolve(__dirname, 'src/data/banners.json');
          const mobileAppBannersPath = path.resolve(__dirname, '../mobile-app/src/data/banners.json');

          // GET: Trả về danh sách banners đang lưu trong file JSON
          if (req.method === 'GET') {
            try {
              if (fs.existsSync(webAdminBannersPath)) {
                const data = fs.readFileSync(webAdminBannersPath, 'utf-8');
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.statusCode = 200;
                res.end(data);
                return;
              }
            } catch (err) {
              console.error('[BannersSync] Lỗi đọc file:', err);
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify([]));
            return;
          }

          // POST: Nhận danh sách banners mới / thứ tự mới từ Web Admin, ghi đè vào cả 2 file
          if (req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
            });
            req.on('end', () => {
              try {
                const parsed = JSON.parse(body);
                const banners = Array.isArray(parsed) ? parsed : parsed.banners || [];
                const jsonStr = JSON.stringify(banners, null, 2);

                // Ghi vào web-admin/src/data/banners.json
                fs.mkdirSync(path.dirname(webAdminBannersPath), { recursive: true });
                fs.writeFileSync(webAdminBannersPath, jsonStr, 'utf-8');

                // Đồng bộ sang mobile-app/src/data/banners.json
                try {
                  fs.mkdirSync(path.dirname(mobileAppBannersPath), { recursive: true });
                  fs.writeFileSync(mobileAppBannersPath, jsonStr, 'utf-8');
                } catch (mErr) {
                  console.warn('[BannersSync] Không thể ghi sang mobile-app:', mErr);
                }

                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true, count: banners.length }));
              } catch (err: any) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ success: false, error: err?.message }));
              }
            });
            return;
          }
        }

        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), promotionsSyncPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
