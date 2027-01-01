# Zapnutí cloudu (jednou, jen majitel appky)

Ověřeno podle oficiálního návodu Firebase 1. 1. 2027. Názvy tlačítek se mohou trochu lišit.

1. Na https://console.firebase.google.com založ projekt „Mapa sebe“. Google Analytics nezapínej. Zůstaň na tarifu Spark, kartu nezadávej.
2. Na přehledu projektu klepni na ikonu Web (`</>`), název „Mapa sebe“, Firebase Hosting nezapínej, **Register app**. Zobrazený `firebaseConfig` patří do `CLOUD` v `cloud.js`. Je veřejný, není to heslo.
3. **Security › Authentication › Sign-in method**: zapni **Google** a **Email/Password**.
4. **Authentication › Settings › Authorized domains**: přidej `2ahoj.github.io`.
5. **Authentication › Users › Add user**: `claude@mapa-sebe.app` a dlouhé náhodné heslo. Tenhle účet musí vzniknout dřív než pravidla.
6. **Firestore › Create database**: Standard edition, umístění `eur3`, **Production mode**. Nikdy Test mode.
7. **Firestore › Rules**: vlož obsah `pravidla.txt`, `TVUJ-GMAIL` nahraď svým Gmailem malými písmeny, **Publish**.
8. Heslo z kroku 5 ulož do nastavení cloudového prostředí Claude jako proměnnou `MAPA_HESLO`. Do chatu ani do repozitáře nepatří. Platí až v nové konverzaci.

Bezplatný limit: 1 GiB dat, 50 000 čtení a 20 000 zápisů denně.

Zkouška bez ostrých dat (Java 25+): ve složce s `firebase.json` (auth 9099, firestore 8085, pravidla s `majitel@gmail.com`)
`npx firebase emulators:exec --project demo-mapa "node testy/test_cloud.js"`.
