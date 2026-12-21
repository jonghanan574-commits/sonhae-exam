# 보험설계사 쪽집게 음성 빌드

강의 제목, 첫 자막, 길이, 사례 사진이 바뀌면 ImageMagick을 설치한 환경에서 `node scripts/build-openings.cjs`를 실행한다. 생성한 `dist/vod-openings.js`와 `dist/vod-posters.webp`도 함께 반영한다.

운영 배포에는 `dist`와 로그인 처리기, 두 종류의 해설 음원이 필요하다.
저장소 루트에서 아직 존재하지 않는 출력 디렉터리로 빌드한다.

```sh
node scripts/stage-pages.mjs ../pages-release
node tests/verify-media.cjs
node tests/player-browser.cjs ../pages-release
```

빌드 환경에는 Node.js 22 이상, Python 3, NumPy, SciPy, libmp3lame을 포함한 FFmpeg가 필요하다.
브라우저 검사에는 Playwright와 Chromium을 사용한다. 별도 실행 파일을 쓰면
`CHROMIUM_PATH`에 해당 경로를 지정한다.

- 원본은 24kHz 모노, 48kbps로 보관한다. 기존 앱과 네트워크 오류 복구 경로가 사용한다.
- 보정은 원본에서 한 번만 한다. 저주파를 줄이고 큰 치찰음만 선택적으로 완화한다.
  무음에 가까운 구간은 부드럽게 낮추고 피크에는 여유를 둔다.
- 96kbps 보정본은 모의고사 `speech-v2/`와 과목별 `speech-p2/`에 저장한다.
  24ms당 원본 144바이트, 보정본 288바이트이므로 문항 기준 시간과 자막은 그대로 유지된다.
- 빌드가 인코더 지연을 보정하고 프레임 개수, 독립 디코딩 여부, 음량과 정렬을 검사한다.
  검사를 통과한 출력 디렉터리 전체를 Pages에 배포한다.
- 보정 알고리즘이나 기준 음원이 바뀌면 보정본 URL과 서비스 워커 캐시 규칙도 갱신한다.
