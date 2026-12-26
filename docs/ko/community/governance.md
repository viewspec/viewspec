# 거버넌스

ViewSpec은 maintainer 주도 거버넌스를 사용합니다.

## Maintainer 책임

- 플랫폼 독립 언어 설계를 보존합니다.
- 언어 변경을 [DECISIONS.md](../../../DECISIONS.md)에 비추어 검토합니다.
- 생성 산출물이 `.vl`과 `.vsp` 원본 문서를 대체하지 않도록 합니다.
- AI 기여 정책과 행동 강령을 집행합니다.
- npm 패키지 배포를 의도적이고 재현 가능하게 유지합니다.

## 의사결정

지속적인 기술 결정은 [DECISIONS.md](../../../DECISIONS.md)에 기록해야 합니다. 작은 구현 세부 사항은 PR 논의에서 처리할 수 있습니다.

## 릴리스 권한

npm publish 권한이 있는 maintainer만 패키지를 배포할 수 있습니다. 릴리스는 [release.md](../release/release.md)의 CalVer 정책을 따릅니다.
