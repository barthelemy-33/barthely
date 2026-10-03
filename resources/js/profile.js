<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Mon profil</title>

    <link rel="preconnect" href="https://fonts.bunny.net" />
    <link
      href="https://fonts.bunny.net/css?family=instrument-sans:400,400i,500,500i,600,600i,700,700i"
      rel="stylesheet"
    />

    <style>
      :root {
        --sand-1: #fdfdfc; --sand-2: #f9f9f8; --sand-3: #f1f0ef;
        --sand-4: #e9e8e6; --sand-5: #e2e1de; --sand-6: #dad9d6;
        --sand-7: #cfceca; --sand-8: #bcbbb5; --sand-9: #8d8d86;
        --sand-10: #82827c; --sand-11: #63635e; --sand-12: #21201c;
      }
    </style>

    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        theme: {
          extend: {
            fontFamily: { sans: [ "Instrument Sans", "sans-serif" ] },
            colors: {
              primary: { DEFAULT: "#5A45FF", lighter: "#a599ff" },
              sand: {
                1: "var(--sand-1)", 2: "var(--sand-2)", 3: "var(--sand-3)",
                4: "var(--sand-4)", 5: "var(--sand-5)", 6: "var(--sand-6)",
                7: "var(--sand-7)", 8: "var(--sand-8)", 9: "var(--sand-9)",
                10: "var(--sand-10)", 11: "var(--sand-11)", 12: "var(--sand-12)"
              }
            }
          }
        }
      };
    </script>

    @vite(['resources/css/app.css', 'resources/js/app.js'])
    @stack('dumper')
  </head>
  <body class="min-h-screen w-full font-sans bg-sand-2 text-sand-12 flex items-center justify-center p-4">
    <div class="w-full max-w-sm bg-sand-1 border border-sand-4 rounded-xl p-6">
      <h1 class="text-2xl font-bold mb-6 text-center">Mon profil</h1>

      <div class="flex flex-col gap-3 text-sm">
        <div class="flex justify-between border-b border-sand-4 pb-2">
          <span class="text-sand-10">Nom d'utilisateur</span>
          <span class="font-medium">{{ user.username }}</span>
        </div>
        <div class="flex justify-between border-b border-sand-4 pb-2">
          <span class="text-sand-10">Nom complet</span>
          <span class="font-medium">{{ user.fullName }}</span>
        </div>
        <div class="flex justify-between border-b border-sand-4 pb-2">
          <span class="text-sand-10">Email</span>
          <span class="font-medium">{{ user.email }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-sand-10">Rôle</span>
          <span class="font-medium">{{ user.role }}</span>
        </div>
      </div>

      <div class="flex flex-col gap-2 mt-6">
        <a href="/goToUrl" class="text-center px-4 py-2 rounded-lg border border-sand-6 hover:bg-sand-3">
          ← Retour à mes liens
        </a>
        <button id="logoutBtn" class="px-4 py-2 rounded-lg bg-red-50 text-red-600 border border-red-300 hover:bg-red-100">
          Se déconnecter
        </button>
      </div>
    </div>
  </body>
</html>