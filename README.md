# 🏃 러닝 캘린더 — 국내 마라톤·러닝 대회 일정 사이트

별도 빌드 없이 파일만 올리면 바로 운영되는 **정적 웹사이트**입니다.
2026년 12월 ~ 2027년 5월 국내 마라톤·하프·10km·5km·트레일·울트라 대회 **43개**를 공식 홈페이지·공식 접수처와 대조해 수록했습니다(기준일 2026-12-20).

- `file://`로 `index.html`을 더블클릭해 열어도, GitHub Pages·Vercel·Netlify 같은 정적 호스팅에 올려도 그대로 동작합니다.
- 외부 라이브러리·CDN·빌드 도구가 **전혀 필요 없습니다**. (HTML + CSS + 순수 JavaScript)

---

## 1. 폴더 구조

```
running-races-site/
├── index.html          # 메인 페이지 (히어로 · 필터 · 대회 카드 · 제휴/배너 섹션)
├── styles.css          # 메인 + 운영자 페이지 공용 스타일 (반응형 포함)
├── app.js              # 필터·검색·정렬·D-day 계산·카드 렌더링
├── admin.html          # 운영자 페이지: 대회 추가·수정·삭제 + 데이터 내보내기
├── admin.js            # 운영자 페이지 로직 (localStorage 임시 저장, 코드 생성)
├── data/
│   ├── races.js        # ★ 실제 사이트가 읽는 데이터 (window.RACES_DATA)
│   └── races.json      # 같은 내용의 JSON (도구·백업용, 사이트는 읽지 않음)
└── README.md           # 이 문서
```

> **데이터는 `fetch`가 아니라 `<script src="data/races.js">`로 불러옵니다.**
> 그래서 `file://`로 열어도 CORS 오류 없이 동작하고, 정적 호스팅에서도 추가 설정이 필요 없습니다.
> 데이터를 바꿀 때는 항상 **`data/races.js`** 를 교체하세요.

---

## 2. 로컬에서 바로 확인하기

### 방법 A — 파일 더블클릭
`index.html`을 크롬·사파리·엣지 등 브라우저로 열면 끝입니다.

### 방법 B — 로컬 웹 서버 (배포 환경과 동일하게 확인)
프로젝트 폴더에서 아래 명령을 실행한 뒤 `http://localhost:8000` 으로 접속합니다.

```bash
# Python 3가 있다면
python3 -m http.server 8000

# 또는 Node.js가 있다면
npx serve .
```

종료는 터미널에서 `Ctrl + C`.

---

## 3. 무료로 배포하기

사이트 전체가 정적 파일이라 어느 호스팅에나 그대로 올리면 됩니다. **아래 셋 중 편한 하나만** 하면 됩니다.

### 3-1. GitHub Pages (가장 무료·간단)

1. GitHub에 새 저장소(Repository)를 만듭니다. 이름 예: `running-races` (Public 권장).
2. 이 폴더(`running-races-site/`) 안의 파일을 **폴더째가 아니라 안의 파일을 저장소 루트에** 올립니다.
   - 웹에서 하려면: 저장소 페이지 → **Add file → Upload files** → `index.html`, `styles.css`, `app.js`, `admin.html`, `admin.js`, `README.md`, `data` 폴더를 통째로 끌어다 놓고 **Commit changes**.
   - git CLI로 하려면:

     ```bash
     cd running-races-site
     git init
     git add .
     git commit -m "first commit"
     git branch -M main
     git remote add origin https://github.com/<내아이디>/running-races.git
     git push -u origin main
     ```

3. 저장소 → **Settings → Pages → Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main** / 폴더: **/(root)**
   - **Save** → 1~2분 뒤 `https://<내아이디>.github.io/running-races/` 로 접속됩니다.
4. 업데이트할 때는 `data/races.js` 등을 다시 커밋/업로드하면 1~2분 안에 자동 반영됩니다.

> 저장소 이름을 `<내아이디>.github.io` 로 만들면 `https://<내아이디>.github.io/` 루트로 서비스됩니다.

### 3-2. Vercel

1. [vercel.com](https://vercel.com) 로그인 → **Add New… → Project**.
2. GitHub 저장소를 연결(Import)합니다. (또는 [vercel.com/new](https://vercel.com/new) 에서 저장소 선택)
3. 설정은 아래처럼 두면 됩니다.
   - **Framework Preset**: `Other`
   - **Root Directory**: 저장소에 이 사이트 파일만 올렸다면 `./`, 상위 폴더가 있다면 `running-races-site`
   - **Build Command**: 비워 둠 (또는 `None`)
   - **Output Directory**: `./` (Root Directory 기준)
4. **Deploy** → `https://<프로젝트명>.vercel.app/` 주소가 발급됩니다.
5. CLI를 쓴다면 이 폴더에서:

   ```bash
   npx vercel --prod
   ```

   (안내에 따라 로그인하고, Framework는 Other / 빌드 명령 없음으로 선택)

### 3-3. Netlify

- **가장 쉬운 방법(드래그 앤 드롭)**: [app.netlify.com/drop](https://app.netlify.com/drop) 에 `running-races-site` 폴더를 통째로 끌어다 놓으면 바로 배포됩니다.
- **Git 연동**: [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project** → GitHub 저장소 선택 →
  - **Base directory**: (사이트 파일만 저장소 루트면 비워 둠 / 상위 폴더 구조면 `running-races-site`)
  - **Build command**: 비워 둠
  - **Publish directory**: `.` (또는 `running-races-site`)
  - **Deploy site**
- **CLI**:

  ```bash
  npx netlify deploy --prod --dir .
  ```

### 그 밖에
Cloudflare Pages, Firebase Hosting, 카페24·가비아 등 정적 호스팅에도 같은 파일을 올리면 됩니다. `fetch`·서버가 필요 없어 설정할 것이 없습니다.

### 배포 후 체크리스트
- [ ] 메인 페이지에서 대회 목록과 필터가 보인다
- [ ] `https://내주소/admin.html` 로 운영자 페이지가 열린다 (검색엔진에 노출되지 않도록 `noindex` 처리됨)
- [ ] 모바일에서 카드가 1열로 잘 보인다
- [ ] `index.html` 하단의 **데이터 기준일**이 맞다

---

## 4. 대회 일정 업데이트하는 방법

### 방법 A — `admin.html` (권장, 코딩 불필요)

1. 사이트의 `admin.html` 을 엽니다. (로컬 파일이면 `admin.html` 더블클릭)
2. **① 대회 정보 입력** 폼에서 새 대회를 입력하거나, **② 등록된 대회 목록**에서 [편집]을 눌러 기존 대회를 고칩니다.
3. **목록에 저장**을 누릅니다. (이때 브라우저 `localStorage`에 자동 임시 저장됩니다)
4. **③ 데이터 내보내기** 오른쪽에서
   - **현재 탭 코드 복사** → 코드를 복사하거나
   - **races.js 다운로드** → `races.js` 파일을 받습니다.
5. 내 사이트의 `data/races.js` 파일을 복사한 코드로 **통째로 덮어쓰거나**, 받은 `races.js`로 교체합니다.
6. GitHub Pages·Vercel·Netlify 등에 다시 업로드(또는 커밋·푸시)하면 반영 완료.
   - 내보낼 때 `updatedAt`(데이터 기준일)이 **그날 날짜로 자동 갱신**됩니다.

> ⚠️ `admin.html`에서 편집한 내용은 내 브라우저에만 임시 저장되므로 **내보내서 파일을 교체하기 전에는 방문자에게 보이지 않습니다.**
> 실수로 되돌리려면 운영자 페이지 상단의 **초기 data/races.js로 되돌리기**를 누르세요.
> (`admin.html`은 정적 페이지라 비밀번호가 없습니다. 주소를 아는 누구나 열 수 있으므로, 필요하면 호스팅의 접근 제한 기능을 쓰거나 배포 후 삭제하세요.)

### 방법 B — `data/races.js` 직접 수정

`data/races.js`는 아래 형태의 JavaScript 파일입니다. 배열 `races`에 객체를 추가/수정하면 됩니다.
`data/races.json`은 같은 내용의 순수 JSON이니, JSON으로 편집한 경우 `data/races.js`의 `window.RACES_DATA = {...};` 부분에 그대로 붙여 넣어도 됩니다.

```js
window.RACES_DATA = {
  "updatedAt": "2026-12-20",          // 데이터 기준일 (YYYY-MM-DD)
  "title": "전국 러닝 대회 캘린더",
  "note": "안내 문구…",
  "races": [
    {
      "id": "daegu-marathon-2027",     // 고유 ID (영문·숫자·하이픈 권장, 중복 금지)
      "name": "2027 대구마라톤",         // 대회명 (필수)
      "date": "2027-02-28",            // 대회 시작일 YYYY-MM-DD (필수)
      "endDate": null,                 // 여러 날 대회면 종료일, 아니면 null
      "region": "경상",                 // 서울 | 경기 | 강원 | 충청 | 전라 | 경상 | 제주 (필터용)
      "city": "대구",                   // 도시·지역 표기 (예: 경북 경주, 서울 마포, 인천)
      "venue": "국채보상공원 및 시내 일원", // 장소·출발지
      "events": ["풀", "10km", "5km"],   // 카드에 표시할 종목 라벨
      "eventTypes": ["full", "10k", "5k"], // 종목 필터: full, half, 10k, 5k, trail, ultra, other
      "feeSummary": "30,000~90,000원",  // 카드에 굵게 표시할 참가비 요약
      "feeDetail": "풀 90,000 · 10km 60,000 · 5km 30,000",
      "status": "upcoming",            // open(접수중) | upcoming(접수예정) | closed(마감) | tbd(접수 미정)
      "statusNote": "1·2차 마감 → 3차 추가접수 예정 …", // 상태 배지 아래 보충 설명
      "regOpen": "2026-12-22",         // 접수 시작일 (없으면 null) — ‘접수 마감 임박순’ 정렬에 사용
      "regClose": "2026-12-22",        // 접수 마감일 (선착순이면 null 가능)
      "regText": "12.22(화) 10:00~18:00 3차 접수 · 결제 12.23~24", // 접수 기간 표시 문구
      "officialUrl": "https://daegumarathon.daegu.go.kr/",
      "applyUrl": "https://daegumarathon.daegu.go.kr/korAply/index.do", // 없으면 null
      "sourceUrl": "https://runningon.co.kr/races/daegu-marathon-2027", // 확인한 출처
      "verifiedAt": "2026-12-17",      // 정보 확인일
      "description": "대구 도심에서 열리는 …",
      "tags": ["골드라벨", "풀코스", "대구"],
      "highlight": true                // true면 카드 테두리를 강조(추천 대회)
    }
  ]
};
```

#### 꼭 지켜야 할 점
- **문자열은 큰따옴표**, 항목 사이에 **쉼표**를 빠뜨리지 마세요. 마지막 항목 뒤 쉼표는 있어도 되고 없어도 됩니다(JSON 문법상 없이).
- `region`은 반드시 7개 권역 중 하나로 적어야 지역 필터에 잡힙니다.
  - 서울 / 경기(인천 포함) / 강원 / 충청(대전·세종·충남·충북) / 전라(광주·전남·전북) / 경상(부산·대구·울산·경남·경북) / 제주
- `status`에 따라 필터와 배지가 정해집니다. 공식 정보로 확인되지 않은 날짜·참가비는 지어내지 말고 `"추후 공지"` 또는 `null`로 두세요.
- 대회 날짜(D-day)는 방문자의 **오늘 날짜 기준으로 자동 계산**됩니다. `updatedAt`이 7일 이상 지나면 사이트 상단에 “데이터가 오래되었습니다” 안내가 자동으로 뜹니다.
- 수정 후에는 꼭 브라우저에서 새로고침해 확인하세요. (배포 후에는 캐시 때문에 바로 안 보일 수 있으니 강력 새로고침 `Ctrl+Shift+R`)

---

## 5. 수익화 영역 바꾸기 (제휴 링크 · 스폰서 배너)

`index.html`에 수익화용 자리가 세 군데 있습니다. 모두 HTML만 살짝 고치면 됩니다.

### ① 상단 스폰서 배너
`index.html`에서 아래 주석을 찾으세요.

```html
<!-- [스폰서 배너 교체 영역 시작] -->
<aside class="sponsor-slot" aria-label="스폰서 배너 자리"> … </aside>
<!-- [스폰서 배너 교체 영역 끝] -->
```

`<aside>…</aside>` 전체를 원하는 배너 HTML(이미지 링크, 애드센스 코드 등)로 바꾸면 됩니다.
예:

```html
<aside aria-label="스폰서 배너">
  <a href="https://광고주링크" target="_blank" rel="sponsored noopener">
    <img src="banner.png" alt="스폰서 배너" style="width:100%; border-radius:14px;" />
  </a>
</aside>
```

### ② 러너 추천템 (제휴 링크 카드 4개)
`index.html`의 `<section class="gear" id="gear">` 안에 `<!-- [제휴 링크 교체 1] -->` … `4` 주석이 있습니다.
각 카드의 `href="#gear"` 를 **본인의 쿠팡파트너스 등 제휴 링크**로 바꾸세요.

```html
<a class="gear-card"
   href="https://link.coupang.com/a/발급받은링크"
   rel="sponsored nofollow noopener" target="_blank">
  …
</a>
```

- `rel="sponsored nofollow noopener"` 는 검색엔진에 “광고·제휴 링크”임을 알려 주는 속성이라 그대로 두는 것이 좋습니다.
- 쿠팡파트너스는 **대가성 문구**를 함께 표시해야 합니다. 카드 아래 `.gear-note` 문구를 본인 상황에 맞게 수정하세요.
  - 예: “이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.”
- 카드 제목·설명·아이콘(이모지)·개수는 자유롭게 바꿀 수 있습니다. 카드를 늘리면 `.gear-grid`가 자동으로 줄바꿈됩니다.
- 애드센스를 붙이려면 `index.html`의 `</head>` 앞에 애드센스 스크립트를 넣고, 원하는 자리에 광고 단위 코드를 넣으면 됩니다.

### ③ 꿀팁·안내 문구
`Race Tips` 섹션과 푸터의 면책 문구도 자유롭게 수정할 수 있습니다.

---

## 6. 디자인·문구 커스터마이즈

- **색상**: `styles.css` 맨 위 `:root`의 변수만 바꾸면 전체 테마가 바뀝니다.
  - `--accent` (주황/포인트), `--navy` (짙은 남색), `--bg`, `--surface`, `--green`, `--blue` 등
- **사이트 이름**: `index.html`(title·brand), `admin.html`, `app.js`의 문구를 바꾸면 됩니다. (데이터의 `title`은 `data/races.js`에서)
- **폰트**: 별도 웹폰트를 쓰지 않고 방문자 기기에 설치된 한글 폰트(Pretendard → Apple SD Gothic Neo → 맑은 고딕)를 순서대로 사용합니다. 웹폰트를 쓰려면 `styles.css`의 `--font` 앞에 추가하세요.
- **섹션 숨기기**: 필요 없는 섹션(`sponsor-slot`, `gear`, `tips`)은 `index.html`에서 해당 `<section>`/`<aside>`를 지우면 됩니다.

---

## 7. 수록 데이터 안내

- **기준일**: 2026-12-20 · **수록 대회**: 43개 (2026.12 ~ 2027.05)
- **수집 방법**: 러닝온(runningon.co.kr)의 대회 상세·월별 일정을 각 대회 공식 홈페이지·공식 접수처(마라톤온라인·전국마라톤협회 등) 공지와 대조해 정리했습니다. 각 카드의 **출처** 링크에서 확인한 페이지를 볼 수 있습니다.
- **확인되지 않은 정보**: 지어내지 않고 “추후 공지”·빈 종목 표시·`null`로 두었습니다. 예) 2027 성주 참외 전국 마라톤(종목·참가비 추후 공지), 제주MBC 국제평화마라톤·서울하프마라톤(접수 일정 추후 공지).
- **접수 상태는 기준일 시점의 스냅샷**입니다. 선착순 대회는 정원이 차면 마감일 전에 닫히므로, 방문자에게는 각 카드의 공식 링크 확인을 안내하고 있습니다.
- 대회 일정·참가비·접수 상태는 주최 측 사정으로 바뀔 수 있습니다. 중요한 결정 전에는 공식 공지로 확인하세요.
- 대회명·상표는 각 권리자에게 귀속됩니다. 이 사이트는 어떤 대회의 주최·주관·접수 대행 기관도 아닙니다.

---

## 8. 문제 해결 (FAQ)

| 증상 | 해결 |
| --- | --- |
| “대회 데이터를 불러오지 못했습니다” | `data/races.js`가 `index.html`과 같은 폴더 구조(`data/`)에 있는지 확인하세요. 파일 이름·대소문자도 확인. |
| 데이터를 고쳤는데 사이트가 그대로 | 배포 후라면 캐시 때문일 수 있습니다. 강력 새로고침(`Ctrl+Shift+R` / 모바일은 새로고침) 후 다시 확인하세요. GitHub Pages는 반영까지 1~2분 걸립니다. |
| `admin.html` 편집 내용이 사라졌다 | 편집 내용은 브라우저 임시 저장본(localStorage)에만 있습니다. 다른 브라우저·시크릿 모드·기기 변경 시에는 남아 있지 않으니, 반드시 **내보내서 `data/races.js`를 교체**하세요. |
| `admin.html`에서 다운로드가 안 된다 | 일부 모바일 브라우저는 파일 다운로드를 막을 수 있습니다. **현재 탭 코드 복사**를 눌러 붙여넣기 하거나 PC에서 사용하세요. |
| JSON 오류가 난다 | 문자열 큰따옴표, 쉼표 누락, `null` 대소문자를 확인하세요. `admin.html`의 내보내기 코드를 쓰면 형식 오류가 없습니다. |
| 한글이 깨진다 | 파일을 저장할 때 인코딩이 **UTF-8**인지 확인하세요. |

---

## 9. 라이선스·이용 안내

이 사이트의 코드(HTML/CSS/JS)는 자유롭게 수정·배포해 사용하실 수 있습니다. 다만 대회 이름·로고·공지 내용과 제휴 링크는 각 권리자·제휴 프로그램의 약관을 따르세요.
