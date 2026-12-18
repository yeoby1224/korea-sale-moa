# 🛍️ 세일모아 — 백화점·아울렛 세일 모음

롯데·신세계·현대·갤러리아·AK플라자·스타필드의 **백화점·아울렛·쇼핑몰**에서 지금 진행 중인 공식
세일·행사를 한 화면에 모아 보여 주는 정적 웹사이트입니다. 빌드 도구 없이 그대로 올리면 동작합니다.
(데이터 기준일 2026-12-18, 141건)

```
sale-moa-web/
├── index.html          # 메인 (검색·필터·정렬·카드↔한 줄 보기·즐겨찾기)
├── style.css           # 디자인 (라이트/다크 자동)
├── app.js              # data/sales.json 을 읽어 카드/한 줄 목록으로 그림
├── about.html          # 서비스 소개 · 이용안내 · 문의(yeoby)
├── privacy.html        # 개인정보처리방침
├── favicon.svg         # 탭 아이콘 (태그 + %)
├── apple-touch-icon.png # 홈 화면 아이콘 (180×180)
├── og-image.png        # 카톡·SNS 공유 미리보기 (1200×630, data/sales.json 값으로 생성)
├── robots.txt
├── sitemap.xml
├── data/
│   └── sales.json      # 행사 데이터 (이 파일만 갱신하면 사이트가 바뀜)
├── scripts/
│   ├── update_sales.py # 공식 페이지 재확인 → 만료 정리 → sales.json 갱신
│   ├── build_miniapp.py# 미니앱용 단일 HTML 생성
│   ├── make_assets.py  # og-image.png · apple-touch-icon.png 다시 굽기
│   └── update.log      # 갱신 로그
└── tests/
    ├── test_site.py    # Playwright 검증 (177개 항목)
    ├── test_deploy.py  # 배포 직전 점검 (80개 항목) + 블로그용 스크린샷
    ├── test_zip.py     # 배포 ZIP 검증 (18개 항목)
    └── shots/          # 검증 스크린샷
```

## 데이터

`data/sales.json` 한 파일입니다. 항목 필드:

| 필드 | 설명 |
|---|---|
| `id` | `lt-…`/`ss-…`/`hd-…` 형식의 고유 ID |
| `retailer` | `롯데` / `신세계` / `현대` / `갤러리아` / `AK플라자` / `스타필드` |
| `store_type` | `백화점` / `아울렛` / `쇼핑몰` |
| `branch` | 지점명 (예: `잠실점`, `송도점`). 전사 공통 행사는 `전 지점 공통` |
| `title` | 행사명 (공식 페이지 표기 그대로) |
| `category` | `패션` / `잡화·뷰티` / `리빙·가전` / `식품` / `키즈·스포츠` / `전관·사은` |
| `start_date`, `end_date` | `YYYY-MM-DD` |
| `summary` | 기간·장소·할인 조건 한 줄 (사실만) |
| `official_url` | 유통사 공식 행사 페이지 |
| `source` | 출처 표기, `collected_at` 수집일 |
| `is_all_branches` | `true`면 전 지점 공통 행사 (`branch`도 `전 지점 공통`) — 유통사(백화점) 기준 단일 기준 |

수집 원칙: **각 유통사 공식 홈페이지의 쇼핑 하이라이트·행사 안내 페이지만** 참고하고, 행사명·기간·장소만
가져옵니다. 블로그·뉴스 기사 본문이나 사진은 복제하지 않습니다.

‘전 지점 공통’은 **유통사(백화점) 기준 한 가지**로만 분류합니다. 2026-12-18 공식 페이지 확인 결과
롯데 4·현대 2·AK플라자 3·스타필드 1건(10건)이 있고, **신세계·갤러리아는 공식 이벤트 페이지가 점포별 목록만
제공해 전 지점 공통 표기 행사가 없어 0건**입니다(없는 대로 표시).

### 보기 전환 · 한 줄 보기 · 콤팩트 필터

* 결과 줄 오른쪽의 **`카드 | 한 줄`** 토글로 보기를 바꿉니다. 선택은 `localStorage`(`salemoa.view`)에 저장어
  새로고침·재방문 후에도 유지됩니다.
* **한 줄 보기**: 행사 제목과 기간(`12.12 ~ 12.18`), D-day 배지가 한 줄씩(collapsed 55px) 이어집니다.
  행을 탭하면 그 자리에서 유통사·형태·분류·지점·요약·공식 링크·지점 즐겨찾기가 펼쳐지고, 다른 행을 열면
  이전 행은 자동으로 접힙니다. 미니앱(`scripts/build_miniapp.py`)도 같은 보기 전환·한 줄 보기를 제공합니다.
* 상단 필터는 문화모아처럼 **2/3 콤팩트** — 필터 칩 높이 27px, 줄 높이 31px, 상단 필터 패널 181.6px(기존 274px의 66%),
  헤더 77.8px(기존 144.6px). 390px 모바일에서 가로 넘침 없음.

### 갱신

```bash
python3 scripts/update_sales.py            # 갱신 (만료 행사 자동 삭제)
python3 scripts/update_sales.py --dry-run  # 결과만 확인
python3 scripts/build_miniapp.py           # 미니앱용 index.html 다시 생성
python3 scripts/make_assets.py             # og-image.png · apple-touch-icon.png 다시 생성
```

`update_sales.py` 는 항목별로 원본을 다시 확인합니다.

* 롯데: `lotteshopping.com` 행사 상세 페이지의 기간 표기를 읽어 갱신
* 현대: `ehyundai.com` 지점별 행사 API(`GetCmsContentsAJX.do`)에서 이벤트 번호로 조회
* 갤러리아·AK플라자·스타필드: 각 공식 상세 페이지의 제목 직후 기간 표기를 읽어 갱신
* 신세계·신세계사이먼, 그리고 상세 주소가 없는 목록형 링크: 스크립트 접근이 차단되거나
  해석할 수 없으면 **기존 값을 유지하고 `scripts/update.log` 에 남깁니다**
  (사이트는 브라우저로는 정상 열립니다. 이 경우 데이터는 수동으로 확인해 갱신하세요.)

cron 예시(매일 07:30):

```
30 7 * * * cd /path/to/sale-moa-web && /usr/bin/python3 scripts/update_sales.py >> scripts/cron.log 2>&1
```

## 광고 코드 넣는 곳 (한 군데만)

`index.html` 안의 주석 두 곳입니다. 애드센스/카카오 애드핏에서 받은 코드를 주석 **바로 아래**에 붙이면
상단·하단 광고가 자리에 들어갑니다.

```html
<!-- AD_SLOT_TOP -->
  <!-- 여기에 상단 광고 코드 -->
<!-- /AD_SLOT_TOP -->

<!-- AD_SLOT_BOTTOM -->
  <!-- 여기에 하단 광고 코드 -->
<!-- /AD_SLOT_BOTTOM -->
```

광고 심사 대비 이미 갖춰 둔 것:

* 서비스 소개(`about.html`) · 이용안내 · 개인정보처리방침(`privacy.html`) · 문의 메일
* `title` / `description` / `og:*` / `canonical` / JSON-LD, `robots.txt`, `sitemap.xml`
* 본문 콘텐츠(행사 141건)와 자체 디자인, 모바일 대응

주소·문의 메일은 이미 실제 값으로 들어가 있습니다: `https://yeoby1224.github.io/korea-sale-moa`
(`index.html`·`about.html`·`privacy.html`·`sitemap.xml`·`robots.txt`) 와 `lsyibbo@gmail.com`.
다른 주소로 옮기면 같은 자리를 그 주소로 바꾸고 zip을 다시 만드세요.

## 호스팅

정적 파일이라 어디든 그대로 올라갑니다.

### 배포 패키지(ZIP) 만들기

```bash
python3 scripts/build_zip.py     # → /workspace/downloads/sale-moa-web.zip
```

사이트에 필요한 12개 파일만 골라 묶고(`tests/`·`scripts/` 제외), zip 안의 `README.md` 는
배포 안내(`downloads/sale-moa-deploy/README.md`)로 넣습니다. 압축을 풀면 `index.html` 이 맨 위에
오도록 되어 있어 Netlify Drop 에 zip 째로 끌어다 놓아도 됩니다.

### Cloudflare Pages
1. 이 폴더를 GitHub 저장소에 올립니다.
2. Cloudflare 대시보드 → Workers & Pages → Create → Pages → Connect to Git → 저장소 선택.
3. Build command: *(비움)*, Build output directory: `/` (저장소 루트가 `sale-moa-web` 이면 그 폴더명).
4. Save and Deploy → `https://<project>.pages.dev` 주소가 나옵니다.

### GitHub Pages
1. 저장소에 이 폴더를 올리고 Settings → Pages → Source: *Deploy from a branch*.
2. Branch: `main`, Folder: `/ (root)` (또는 `/docs`) → Save.
3. `https://<user>.github.io/<repo>/` 로 열립니다. (`data/sales.json` 도 같이 올라가야 합니다.)

### Vercel
1. `vercel` CLI 또는 대시보드에서 저장소 Import.
2. Framework Preset: **Other**, Build Command 없음, Output Directory: `.` → Deploy.

어디든 올린 뒤 확인할 것: `/` 에서 카드가 보이는지, `/data/sales.json` 이 200으로 열리는지
(차단되면 목록이 비어 보입니다), `/about.html`·`/privacy.html` 이 열리는지.

## 검증

```bash
LD_LIBRARY_PATH=/workspace/browser-libs/usr/lib/x86_64-linux-gnu python3 tests/test_site.py
LD_LIBRARY_PATH=/workspace/browser-libs/usr/lib/x86_64-linux-gnu python3 tests/test_deploy.py
```

`test_site.py` — 데이터(141건·기존 67건 유지·공식 URL), 360px·1280px, 라이트·다크, 유통사·형태·지점·분류 필터,
전 지점 공통 특별 필터(유통사별 교차 필터 포함), 검색·정렬·즐겨찾기, 카드↔한 줄 보기 전환·행 탭 상세 펼침·새로고침 유지,
상단 필터 2/3 콤팩트, 소개/개인정보 페이지, 미니앱 상세 시트·한 줄 보기까지 177개 항목을 검사하고 `tests/shots/` 에 스크린샷을 남깁니다.

`test_deploy.py` — 배포 직전 점검 80개 항목: 공유용 에셋(파비콘·터치 아이콘·OG 1200×630)과 `<head>` 연결,
실제 경로에서의 141건 렌더, 지점 필터·전 지점 공통 필터, 한 줄 보기·상세 펼침(`downloads/sale-moa-deploy/sale-moa-list-view.png`),
상단 필터 콤팩트, 콘솔 에러 0, 외부·실패 요청 0, 자원 200 응답.
블로그용 화면 스크린샷은 `/workspace/downloads/sale-moa-deploy/` 에 저장합니다.

`test_zip.py` — 만들어진 배포 ZIP 을 빈 폴더에 풀어 그 폴더만으로 사이트가 도는지 확인(18개 항목).

## 알아둘 점

* 이 사이트는 롯데·신세계·현대·갤러리아·AK플라자·스타필드 및 각 브랜드와 **제휴 관계가 없는** 정보 모음 서비스입니다.
* 가격·재고·사은 조건은 수집하지 않습니다. 카드의 ‘공식 페이지’ 링크로 확인하도록 안내하고 있습니다.
