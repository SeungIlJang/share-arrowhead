# 모두의 화살촉 앱 재빌드 요청 — 오프라인 폴백 번들 교체

> **대상**: AAB 빌드를 담당하는 세션
> **작성**: 2026-12-04 · 화살촉 세션
> **요청 범위**: 번들 안의 `www/game.html` 한 파일 교체 + versionCode +1. 그 외 변경 없음.

---

## 1. 한 줄 요약

앱에 들어 있는 **오프라인 폴백 게임이 v0.3(2026-10월, 가로 배치)** 입니다.
현재 운영 중인 게임은 **v0.7(세로 등반)** 이라 두 달치가 벌어져 있습니다.
`www/game.html` 을 현재 소스로 갈아 끼우고 다시 빌드해 주시면 됩니다.

## 2. 앱 구조 — 먼저 이것부터 알아야 합니다

화살촉 앱은 **게임을 담고 있지 않습니다.** 번들의 `www/index.html` 은 OTA 로더입니다.

```js
REMOTE = 'https://seungiljang.github.io/games/tuho.html'
fetch(REMOTE, 5초 타임아웃)
  ├ 성공 → localStorage['ota_tuho'] 에 캐시 → document.write 로 렌더
  ├ 실패 → 캐시가 있으면 캐시를 렌더
  └ 캐시도 없으면 → location.replace('game.html')   ← 여기가 문제의 폴백
```

즉 **평소에는 웹 배포본(v0.7)이 뜹니다.** 번들된 `game.html` 은 *설치 직후 오프라인*
일 때만 쓰입니다. 한 번이라도 온라인으로 실행하면 그 뒤로는 캐시가 폴백이 됩니다.

> 그래서 **급한 장애는 아닙니다.** 다음 정기 업데이트에 끼워 주셔도 됩니다.

## 3. 현재 번들 내용 (`arrowhead-v4c4.aab`, 2026-11-05 빌드)

```
base/assets/public/
  index.html          1,731 B   ← OTA 로더. 건드리지 마세요
  game.html          47,214 B   ← 교체 대상. v0.3
  cordova.js              0 B
  cordova_plugins.js      0 B
```

`game.html`(v0.3)에는 **광고 차단 스위치(`ADS_ENABLED`)가 아예 없고**
`AD_USE_TEST=false` + 실유닛이 박혀 있습니다. 정지 기간(11-03~12-02)에도 이 경로로는
실광고가 나갔을 수 있습니다. 광고를 12-04 에 재개했으므로 **지금은 규정 위반이 아니지만**,
교체하면 현재 소스와 같은 스위치 구조를 갖게 되어 다음에 또 꺼야 할 때 일관되게 처리됩니다.

## 4. 해야 할 일

### ① `www/game.html` 교체

```
D:/AI/workspace/game/share-arrowhead/index.html   →   <앱 프로젝트>/www/game.html
```

그대로 복사하면 됩니다. 이름만 `game.html` 로 바꿔 주세요.

- 현재 소스는 **171 KB** 입니다(기존 47 KB). 누각 아트 8장이 data URL 로 들어 있어서
  커졌습니다. **외부 파일 의존이 0** 이라 `www/assets/` 같은 걸 추가할 필요는 없습니다.
- 소스에는 이미 `ADS_ENABLED=true`(재개 상태)와 UA 기반 테스트 유닛 분리가 들어 있습니다.

### ② versionCode +1

최신 AAB 파일명이 `arrowhead-v4c4` 입니다. **플레이 콘솔에서 실제 게시된 versionCode 를
확인하고 +1** 해 주세요 — 제가 콘솔을 볼 수 없어 파일명으로만 추정했습니다.

### ③ 건드리지 말아야 할 것

- `www/index.html` (OTA 로더) — 이게 바뀌면 배포 경로가 깨집니다
- `appId` = `com.moduseries.arrowhead`
- 광고 유닛 ID, `capacitor.config` 의 `webDir`

## 5. 검증

교체한 파일로 하네스를 돌려 주세요. **183검사 전부 통과해야 합니다.**

```bash
cd D:/AI/workspace/game/share-arrowhead
node tools/harness.js <앱프로젝트>/www/game.html
```

통과 예시(§12 광고 부분):

```
✓ ADS_ENABLED=true — 광고 재개 상태
✓ 프로덕션 경로에서 실유닛이 선택된다  3/3
✓ 테스트 트랙 빌드는 UA(MSAdsTest)로 갈라져 구글 테스트 유닛을 쓴다
```

**실기기 확인 한 가지**: 설치 직후 **비행기 모드**로 실행해 v0.7(세로 등반, 누각)이
뜨는지 봐 주세요. 가로 화면이 뜨면 교체가 안 된 것입니다.

## 6. 제가 못 하는 것 / 확인이 필요한 것

- **앱 프로젝트가 이 워크스페이스에 없습니다.** `com.moduseries.arrowhead` 로 전체를
  뒤졌지만 `capacitor.config` 도 `android/` 도 없습니다. 어디서 빌드하셨는지 모릅니다.
- **서명 키도 없습니다.** 워크스페이스에 보이는 keystore 는 타워디펜스 것뿐입니다
  (`.gitignore` 가 `*.jks`·`keystore.properties` 를 빼고 있습니다).
  기존 키로 서명해야 업데이트가 올라갑니다.
- **게시된 versionCode 를 모릅니다** (위 ② 참조).

## 7. 참고 — 같은 작업 선례

한방이 2026-12-04 에 `오프라인 폴백 번들 동기화 — 광고 재개 반영` 커밋으로 같은 정리를
했습니다. 그 방식을 그대로 쓰시면 됩니다.
