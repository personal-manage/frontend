# frontend

매매 일지 화면. React, TypeScript, MUI, TradingView Lightweight Charts를 쓴다.

Node 24 LTS를 권장한다.

```bash
npm ci          # 설치
npm run dev     # 개발 서버 http://localhost:5173
npm run build   # 타입 검사와 빌드
npm run lint
npm test
```

개발 서버는 `/api` 요청을 `http://localhost:8080`으로 넘긴다. 다른 주소는 `API_PROXY_TARGET=http://localhost:3000 npm run dev`처럼 바꾼다.
