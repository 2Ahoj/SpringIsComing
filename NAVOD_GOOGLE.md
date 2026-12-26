# Zapnutí přihlášení přes Google (jednou, jen správce appky)

Názvy tlačítek v konzoli Googlu se mohou trochu lišit.

1. Otevři https://console.cloud.google.com, přihlas se a založ projekt „Mapa sebe“.
2. V APIs & Services › Library zapni **Google Drive API**. Pro Garmin a váhu i **Google Health API**.
3. Otevři Google Auth Platform. Vyplň název appky a svůj e-mail, u Audience vyber **External**.
4. V Data Access přidej oprávnění `drive.appdata`. Pro zdraví i `googlehealth.health_metrics_and_measurements.readonly`, `googlehealth.activity_and_fitness.readonly` a `googlehealth.sleep.readonly`.
5. V Clients vytvoř klienta typu **Web application**. Do Authorized JavaScript origins napiš přesně `https://2ahoj.github.io`.
6. Zkopíruj Client ID (končí na `.apps.googleusercontent.com`) a vlož ho do `GOOGLE_ID` na začátku `google.js`. Je veřejné. Client secret appka nepotřebuje, nikam ho nevkládej.
7. V Audience klepni na **Publish app**. V režimu Testing musíš každého přidat ručně a souhlas po 7 dnech propadá.

Oprávnění ke zdraví patří k omezeným: bez ověření Googlem je smí používat nejvýš 100 lidí a uvidí varování o neověřené appce.
