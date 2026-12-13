// PM2 process definition for the SetuServe frontend (Next.js standalone build)
//
//   pm2 start pm2-ecosystem.config.cjs
//   pm2 save
//   pm2 startup   // follow the printed command to enable boot persistence
//
module.exports = {
  apps: [
    {
      name: "setuserve-frontend",
      script: "./frontend/server.js",
      cwd: "/home/user/setuserve",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "900M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        HOSTNAME: "127.0.0.1",
        // Point this at the Laravel API.
        //   VPS variant:              http://127.0.0.1:8000
        //   Hostinger shared hosting: https://api.setuserve.com
        LARAVEL_API_URL: "http://127.0.0.1:8000",
      },
    },
    {
      name: "setuserve-queue",
      script: "./backend/artisan",
      args: "queue:work --sleep=3 --tries=3 --max-time=3600",
      cwd: "/home/user/setuserve/backend",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      env: {
        APP_ENV: "production",
      },
    },
  ],
};
