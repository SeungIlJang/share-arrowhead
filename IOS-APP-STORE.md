# iOS App Store — 모두의 화살촉 (2026-12-23 첫 제출)

- 앱: 모두의 화살촉 / `com.moduseries.arrowhead` / ASC 앱 ID 6833331578
- 버전 1.0 (빌드 1) — 2026-12-23 심사 제출, 승인 후 자동 출시
- 팀 QNURT5NDS4, 자동 서명, iPhone 전용(`TARGETED_DEVICE_FAMILY = 1`), 세로 전용

## 프로젝트 구성

이 브랜치(`release/ios-appstore-20261111`)에 Capacitor 6 iOS 래퍼를 새로 만들었다. 딱지치기와 같은 OTA 구조다.

- `www/index.html` — OTA 로더. `https://seungiljang.github.io/games/tuho.html` 을 받아 띄우고, 실패하면 캐시 → `game.html` 순으로 폴백
- `www/game.html` — 오프라인 폴백. 저장소 루트 `index.html` 과 바이트 동일해야 한다 (`npm run copyweb`)
- `ios/App/App/Info.plist` — `GADApplicationIdentifier = ca-app-pub-9017259597860535~2946772009` (iOS AdMob 앱), `ITSAppUsesNonExemptEncryption = false`
- `ios/App/Podfile` — `GoogleUserMessagingPlatform >= 2.7.0, < 3.0.0` 고정 (AdMob 플러그인 6.x 가 UMP 3 API 와 안 맞는다)
- 아이콘 — `games/dl/arrowhead-icon-512.png` 를 1024 로 키워 넣었다. 1024 원본이 생기면 교체할 것

## 빌드·업로드

```bash
npm install && npm run sync
cd ios/App && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 RBENV_VERSION=3.2.2 pod install
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath release/<날짜>/Arrowhead.xcarchive -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath release/<날짜>/Arrowhead.xcarchive -exportOptionsPlist release/<날짜>/ExportOptions.plist -exportPath release/<날짜>/export -allowProvisioningUpdates
```

`release/` 는 빌드 산출물이라 커밋하지 않는다.

## App Store Connect 입력값

- 부제: 전통놀이 투호, 화살을 항아리에 쏙
- 카테고리: 게임 (캐주얼, 액션) / 연령 4+ (광고 "예") / 무료 / 판매 지역: 대한민국
- 콘텐츠 권한: 타사 콘텐츠 없음
- 개인정보: 추적 없음. 대략적 위치·기기 ID·제품 상호작용·광고 데이터(타사 광고+분석, 신원 연결) / 충돌·실적·기타 진단(분석, 연결 안 됨)
- 개인정보 처리방침: https://seungiljang.github.io/privacy/arrowhead-ios.html
- 지원 URL: https://seungiljang.github.io/privacy/arrowhead-support.html
- 키워드: 투호,전통놀이,화살,항아리,던지기,캐주얼,명절,민속놀이,과녁,조준,누각,모두의시리즈
- 스크린샷: `store-assets/ios-6.3/` 4장 (1206×2622). 기존 1170×2532 스토어 샷을 3.6% 키워 좌우 3px 씩 잘랐다
- 심사 메모(영문): 계정 없음, 조작법, AdMob 광고 3종, ATT 미사용, OTA 로딩 구조 설명

## 확인하지 못한 것

- 시뮬레이터·실기기에서 실행해 보지 않았다. 아카이브·업로드 성공과 번들 내용(이름, 번들 ID, GAD ID, iOS 광고 단위)만 확인했다
- 2027년 4월부터 iOS 27 SDK, 배포 타깃 iOS 15 이상이 필요하다는 업로드 경고가 있다 (현재 타깃 13.0)
