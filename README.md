# 성산회 홈페이지 개선 프로젝트

성산회 기존 그누보드4 기반 홈페이지를 그누보드5 기반으로 새로 구축하기 위한 로컬 개발 저장소입니다.

## 현재 구현 범위
- 그누보드5 `v5.6.28` 기준 로컬 부트스트랩 스크립트
- Docker Compose 개발환경 정의
- `theme/sungsan` 커스텀 테마 오버레이
- `news`, `free` 게시판용 커스텀 스킨
- 로그인·회원가입·마이페이지용 `sungsan` 회원 스킨과 회원 허브 화면
- SCSS 디자인 토큰과 빌드 스크립트
- 기존 그누보드4 보드 ID를 새 정보 구조로 매핑하는 마이그레이션 도구
- 공개 범위 검토 플래그와 기존 URL redirect 매핑 생성 도구
- Cafe24 스테이징/전환 체크리스트

## 준비물
- Node.js 24 이상
- Docker Desktop
- Cafe24 SFTP/DB/관리자 접근 권한
- GitHub 저장소 및 협업자 접근 권한

## 로컬 시작
```powershell
Copy-Item .env.example .env
npm ci
npm run build:css
powershell -ExecutionPolicy Bypass -File scripts/bootstrap-gnuboard.ps1
docker compose up -d
```

브라우저에서 `http://localhost:8080`을 열고 그누보드 설치 화면을 진행합니다.

배포 및 브라우저 검수 도구를 사용하려면 `npm ci`로 잠긴 의존성을 설치합니다.

로컬 DB 기본값은 `.env.example`을 기준으로 합니다. 실제 운영 비밀번호는 `.env`에만 두고 Git에 올리지 않습니다.

## 그누보드 설치 후 관리자 설정
1. 그누보드 설치를 완료합니다.
2. `npm run export:setup-sql`로 `docs/generated/sungsan-setup.sql`을 갱신합니다.
3. 스테이징 DB에서 SQL 내용을 검토 후 적용합니다.
4. 관리자에서 테마가 `sungsan`, 게시판 `news/free`와 스킨 `sungsan_news/sungsan_free`로 잡혔는지 확인합니다.
5. 회원 스킨이 `sungsan`으로 잡혔는지 확인합니다.
6. 회원가입은 운영자 승인제로 설정합니다. 설정 SQL은 가입 직후 권한을 `1`로 두므로 운영자가 승인 후 회원 권한을 부여합니다.

## 검증
```powershell
npm run verify
```

`npm run verify`는 마이그레이션 매핑 테스트와 SCSS 빌드를 실행합니다.

마이그레이션 리허설 후 기존 URL redirect 초안을 만들 때는 변환 결과를 JSON 또는 JSONL로 준비한 뒤 다음을 실행합니다.
```powershell
node tools/migration/redirect-map.mjs .\migration-output.json .\redirects.csv csv
node tools/migration/redirect-map.mjs .\migration-output.json .\redirects-apache.txt apache
```

회원, 첨부, 리허설 요약 산출물은 다음 도구로 분리해 만듭니다.
```powershell
node tools/migration/member-transform.mjs .\members.jsonl .\members-import.sql
node tools/migration/file-plan.mjs .\attachments.jsonl .\attachment-copy-plan.json .\board-file-import.sql
node tools/migration/rehearsal-summary.mjs .\rehearsal-bundle.json .\rehearsal-summary.json
```

회원 비밀번호 해시는 이전하지 않으며, 첨부 계획은 `news/free`로 실제 이전된 글만 대상으로 합니다. PHP, HTML, JS, SVG 계열 첨부와 `archive.zip`, `backup.7z`처럼 서버 허용 목록 밖의 첨부는 `blockedRecords`에 표시하고 복사하지 않습니다. 자세한 기준은 `docs/migration/rehearsal-tools.md`를 확인합니다.
`z6_2`, `z6_3`, 소개 페이지 대상 글은 redirect에서 제외되고 `news/free`로 실제 이전된 글만 포함됩니다. `wr_7=review_required` 글은 운영자 검토가 끝날 때까지 redirect CSV/Apache output에서도 제외됩니다.

설정 SQL은 추적 파일인 `tools/setup/sql_write.template.sql`을 기본 입력으로 사용하므로 `www/` 부트스트랩 산출물이 없어도 GitHub 체크아웃에서 재현할 수 있습니다.
그누보드5 코어를 새로 내려받아 `www/adm/sql_write.sql` 기준으로 템플릿 차이를 검토하려면 다음처럼 실행합니다.
```powershell
powershell -ExecutionPolicy Bypass -File scripts/bootstrap-gnuboard.ps1
Copy-Item .\www\adm\sql_write.sql .\tools\setup\sql_write.template.sql
npm run export:setup-sql
```
코어 템플릿을 복사하지 않고 일회성으로만 비교할 때는 `GNUBOARD_WRITE_SQL_TEMPLATE` 환경변수에 `www/adm/sql_write.sql` 경로를 지정해 실행합니다.

PHP와 Docker가 설치된 환경에서는 추가로 다음을 실행합니다.
```powershell
powershell -ExecutionPolicy Bypass -File scripts/bootstrap-gnuboard.ps1
docker compose build
docker compose up -d
```

## 남은 외부 의존 작업
- PHP와 Docker가 설치된 환경에서 `scripts/bootstrap-gnuboard.ps1`, `docker compose build`, `docker compose up -d`를 실행합니다.
- 브라우저에서 `http://localhost:8080`을 열어 홈/소개/소식/자유게시판과 로그인·회원 화면을 확인합니다.
- Cafe24 스테이징에 배포한 뒤 `docs/operations/staging-validation-checklist.md`의 모든 항목에 담당자, 검수일, 증거를 기록합니다.

## 배포 산출물

### GitHub에서 자동 배포

팀원은 작업 브랜치에서 수정하고 `main`으로 Pull Request를 열어 검토를 요청합니다. GitHub Actions의 `verify`가 테스트 및 CSS 빌드를 통과하면 검토 후 `main`에 병합할 수 있습니다.

자동 배포는 `main`의 검증된 커밋을 스테이징 (`https://iesungsan.or.kr/staging/`)에 먼저 적용하고 공개 페이지 검수를 통과하면 운영 (`https://iesungsan.or.kr/`)에도 적용합니다. `cafe24` GitHub Environment에는 `main`에서만 사용할 수 있도록 제한한 SFTP 자격증명과 검증된 SSH 호스트 키 지문을 등록합니다.

`tools/deploy-sftp.mjs`는 테마, 스킨, 확장 및 커스텀 페이지의 변경 파일만 배포하고 변경 전 서버 파일을 웹 루트 외부에 백업합니다. 데이터베이스, 회원 및 게시글 첨부, 서버 설정, 옛 홈페이지 아카이브는 기존 운영 절차로 관리합니다. 배포 단계에서 업로드 또는 사이트 검수가 실패하면 적용된 파일을 복원합니다.

운영자가 로컬에서 변경 예정 파일 수를 확인하려면 `.env.local.env`와 확인된 `CAFE24_HOST_KEY_SHA256` 환경값을 준비하고 다음 명령을 실행합니다.

```powershell
node tools/deploy-sftp.mjs staging --check
node tools/deploy-sftp.mjs production --check
```

자동 배포 기록 및 재실행은 GitHub Actions의 `Verify` 워크플로에서 확인할 수 있습니다.

### 수동 배포 ZIP

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-release.ps1
Get-FileHash -Algorithm SHA256 .\release\sungsan-site-*.zip
```

`scripts/build-release.ps1`는 `release/sungsan-site-YYYYMMDD-HHMMSS.zip`과 같은 이름의 `.sha256` 체크섬 파일을 만듭니다. Cafe24 SFTP 업로드 전후에 ZIP의 SHA256 값이 `.sha256` 파일과 일치하는지 확인합니다. 자세한 절차는 `docs/operations/cafe24-deployment.md`를 확인합니다.

배포 ZIP은 그누보드 설치를 먼저 완료한 경로 위에 덮어쓰는 post-install overlay입니다. 보안과 운영 데이터 보호를 위해 `install/, data/, shop/`은 ZIP에서 제외되며, Cafe24 스테이징 경로에는 이미 `data/dbconfig.php`가 있어야 합니다. 같은 이름으로 생성되는 `.manifest.json`에는 GnuBoard 버전, SHA256, 제외 디렉터리, post-install overlay 여부가 기록됩니다.

## 운영 전환 개요
1. 기존 DB와 `/renewal/data`를 백업하고 `docs/operations/backup-and-restore.md` 기준으로 무결성 값을 남깁니다.
2. 백업을 로컬로 복원해 EUC-KR에서 UTF-8 변환을 리허설합니다.
3. 새 사이트를 Cafe24 스테이징 경로에 업로드합니다.
4. 관리자와 함께 권한, 첨부, 검색, 모바일 화면을 검수하고 `docs/operations/staging-validation-checklist.md`에 결과를 남깁니다.
5. 최종 백업 후 루트 전환합니다.

자세한 절차는 `docs/operations/backup-and-restore.md`, `docs/operations/cafe24-deployment.md`, `docs/migration`을 확인합니다.
