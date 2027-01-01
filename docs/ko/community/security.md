# 보안 정책

ViewSpec은 현재 문서화 언어와 도구 프로젝트입니다. 실행 가능한 UI 런타임이 아닙니다.

## 지원 버전

보안 수정은 최신 릴리스를 대상으로 합니다.

## 취약점 신고

의심되는 취약점은 공개 이슈나 Discussions에 올리지 마세요. [비공개 신고 양식](https://github.com/viewspec/viewspec/security/advisories/new)을 사용하면 maintainer만 내용을 볼 수 있습니다.

버전, 문제가 드러나는 파일이나 명령, 공격자가 할 수 있는 일을 적어 주세요.

## 범위

보안 신고 범위:

- parser 또는 formatter가 의도하지 않은 파일 쓰기를 유발하는 문제
- CLI가 요청한 경로 밖을 예기치 않게 읽거나 쓰는 문제
- 패키지 배포 또는 supply-chain 관련 문제
- 이 프로젝트에 실질적 영향이 있는 dependency 취약점

범위 밖:

- 프레임워크 전용 런타임 보안 기능 요청
- ViewSpec 도구가 원인이 아닌 downstream 생성 애플리케이션의 취약점
