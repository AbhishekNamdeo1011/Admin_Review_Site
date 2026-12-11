# Adverse Card Manager

Adverse Creation ke pre-printed Google review cards ka admin panel. QR aur NFC par ek permanent card URL hota hai. Shop ka Google link update karte hi uske sab active cards naya destination kholte hain.

## Local setup

1. Node 22.12+ aur MongoDB Atlas ya local MongoDB replica set use karo. Atomic batch creation ke liye transactions chahiye. Atlas par apne computer ka IP allow karo.
2. `backend` aur `frontend` folders mein alag-alag `npm ci` chalao. Naye setup ke liye `backend/.env.example` ko `backend/.env` mein copy karo. Database aur login settings backend mein rakho.
3. `MONGODB_URI` mein database name bhi do, jaise `mongodb://127.0.0.1:27017/adverse_card_manager`. Atlas ke liye apna SRV connection string use karo.
4. Backend folder mein `npm run hash` chalao. Hidden prompt mein password type karo aur output ko `ADMIN_PASSWORD_HASH` mein paste karo. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` se `SESSION_SECRET` banao.
5. Backend ke `PUBLIC_BASE_URL` aur `PORT` mein wahi local port do. `adversereview` se do terminals kholo. Pehle mein `cd backend` aur `npm run dev` chalao. Dusre mein `cd frontend` aur `npm run dev` chalao. http://localhost:5173/admin kholo. Vite backend ke configured port par API, scan aur health requests bhejta hai.
6. Built app ke liye frontend mein `npm run build` aur backend mein `npm start` chalao. Configured Express port par `/admin` kholo.

## Counter par activation

Cards → batch size (1–100) → Create batch. Naye cards selected milenge. Export ZIP mein har card ka SVG aur matching manifest.csv hai. QR ka white border preserve karo. Phone ki NFC-writing app mein matching NFC URL ko URL record ke roop mein likho. Card Setup mein single QR download, Copy NFC URL aur Test card bhi hain.

Card select karo → existing shop choose karo ya Add new shop se details bharo → assignment save karo. Shop ka review link direct HTTPS Google link hona chahiye. Website alag admin reference hai. Unassign karne ke liye shop dropdown mein Unassigned save karo. Disable karne par number reserved rehta hai. Permanent delete se number free hota hai. Reuse hone par purana printed QR bhi nayi assignment kholega. Shop delete karne se pehle uske cards hatao ya reassign karo.

## Render par ek service

- Repo connect karke Node Web Service banao. Root Directory woh folder hai jismein `backend` aur `frontend` hain (is workspace mein `adversereview`). Build Command `npm --prefix backend ci --omit=dev && npm --prefix frontend ci --include=dev && npm --prefix frontend run build`, Start Command `npm --prefix backend start`, Health Check Path `/health`.
- Render → Environment mein `NODE_ENV=production`, Atlas ka `MONGODB_URI`, `ADMIN_PASSWORD_HASH` aur strong `SESSION_SECRET` set karo. Atlas user ko app database mein read/write do aur Render ke outbound IPs ko Atlas Network Access mein allow karo. Render apna PORT deta hai.
- Settings → Custom Domains mein apna subdomain add karo, DNS provider par Render ke diye record set karo aur Verify karo. HTTPS certificate active hone do. [Render custom domains](https://render.com/docs/custom-domains)
- **Print karne se pehle** Render → Environment → `PUBLIC_BASE_URL` mein final HTTPS origin set karo, jaise `https://go.adversecreation.in` (domain tumhara aur verified hona chahiye). End mein slash ya path mat lagao. Redeploy karo, isi domain par login karo, ek QR scan karke check karo. Domain badalne par pehle se printed links purane domain par jaate rahenge.

## Health aur external monitoring

`GET /health` sirf `{"status":"ok"}` deta hai. Isse HTTP process check hota hai. Kisi external uptime monitor mein HTTP GET check banao, URL `https://YOUR_DOMAIN/health`, interval 10 minutes aur expected status 200 rakho. Request bhejne ka schedule monitor chalata hai. Express mein koi self-ping timer nahi hai.

Render Free par 15 minute idle rehne se service sleep kar sakti hai. Agli request par cold start lag sakta hai. Monthly instance hours, bandwidth aur build limits lagu hain. Monitor guaranteed uptime nahi deta. [Render Free limits](https://render.com/docs/free)

## Verification

Frontend folder mein `npm run build` aur backend folder mein `npm test` chalao. Test installed Google Chrome aur ek temporary local MongoDB replica set use karta hai. `mongod` PATH par hona chahiye ya `MONGOD_BINARY` mein uska executable path do. Test apna database aur process banata hai, server restart karta hai aur Chrome mein edit, refresh aur delete check karta hai.
