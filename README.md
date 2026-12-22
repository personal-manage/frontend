# frontend

통합 관리 프로그램(주식, 일정, 가계부) 화면. React, TypeScript, MUI, TradingView Lightweight Charts를 쓴다.

Node 24 LTS(24.11 이상)를 권장한다.

```bash
npm ci          # 설치
npm run dev     # 개발 서버 http://localhost:5173
npm run build   # 타입 검사와 빌드
npm run lint
npm test
```

`npm ci`가 pre-commit을 켠다. 커밋할 때 스테이징된 내용으로 린트, 빌드, 커버리지를 검사하며(약 15초), 문서만 바꾼 커밋은 건너뛴다.

개발 서버는 `/api` 요청을 `http://localhost:8081`로 넘긴다. 다른 주소는 `API_PROXY_TARGET=http://localhost:3000 npm run dev`처럼 바꾼다.
