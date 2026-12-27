# frontend

통합 관리 프로그램(주식, 일정, 가계부) 화면. React, TypeScript, MUI, TradingView Lightweight Charts를 쓴다.

Node 24 LTS(24.11 이상)를 권장한다.

```bash
npm ci          # 설치
npm run dev     # 개발 서버 http://localhost:5173 (예시 데이터)
npm run build   # 타입 검사와 빌드
npm run lint
npm run test:e2e  # 빌드한 앱을 띄워 Playwright로 확인
```

`npm run test:e2e`를 처음 돌리기 전에 `npx playwright install --only-shell --no-remove chromium`으로 브라우저를 받는다.

앱은 18173 포트에 뜬다. 다른 폴더에서 동시에 돌릴 때는 `E2E_PORT=18174 npm run test:e2e`처럼 포트를 바꾼다. 같은 폴더에서는 `dist/`를 함께 쓰므로 동시에 돌리지 않는다.

설치는 `npm ci`로 한다. 라이브러리를 더하는 것이 아니면 `npm install`을 쓰지 않는다. npm 10은 `package-lock.json`의 `libc` 항목을 지운다. 라이브러리는 `npx npm@11 install <이름>`으로 더한다.

`npm ci`가 pre-commit을 켠다. 커밋할 때 스테이징된 내용으로 린트와 빌드를 검사하며, 문서만 바꾼 커밋은 건너뛴다.

`develop`과 `main` 대상 PR과 두 브랜치에 병합될 때 GitHub Actions가 린트, 타입 검사, 화면 확인을 돌리고, 결과를 `check` 하나로 모은다. 화면 확인이 실패하면 그 실행의 Artifacts에서 화면과 기록(`e2e-<번호>`)을 3일 동안 받을 수 있다. 압축을 풀고 `npx playwright show-trace <trace.zip 경로>`로 연다(Chrome 필요).

## 예시 데이터와 실제 서버

`npm run dev`는 서버 없이 `src/mock`의 예시 데이터로 화면을 보인다. 본문 맨 위에 예시라는 안내가 나온다. 저장한 내용은 새로고침하면 사라진다. 차트는 예시의 종목코드(`EX0001`~`EX0005`)에서만 나온다. 빌드한 앱에는 예시 데이터가 들어가지 않는다.

실제 서버를 쓰려면 이렇게 띄운다.

```bash
VITE_API=server npm run dev
```

이때 개발 서버는 `/api` 요청을 `http://localhost:8081`로 넘긴다. 다른 주소는 앞에 `API_PROXY_TARGET=http://localhost:3000`을 더해 바꾼다.

예시 데이터가 더 필요 없으면 `src/mock/`, `src/shared/api/http.ts`의 `usesMock`과 바로 아래의 `if`, `src/app/Layout.tsx`에서 `usesMock`을 쓰는 안내, 이 절의 예시 데이터 설명을 지운다.
