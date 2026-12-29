import { defineConfig } from 'vite'
import adonisjs from '@adonisjs/vite/client'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    adonisjs({
      /**
       * Entrypoints of your application. Each entrypoint will
       * result in a separate bundle.
       */
      entryPoints: [
        'resources/css/app.css',
        'resources/js/app.js',
        'resources/js/changePassword.js',
        'resources/js/forgot_password.js',
        'resources/js/login.js',
        'resources/js/password_toggle.js',
        'resources/js/profile.js',
        'resources/js/qr_design.js',
        'resources/js/register.js',
        'resources/js/report.js',
        'resources/js/reset_password.js',
        'resources/js/verify_email.js',
      ],

      /**
       * Paths to watch and reload the browser on file change
       */
      reload: ['resources/views/**/*.edge'],
    }),
  ],
})
