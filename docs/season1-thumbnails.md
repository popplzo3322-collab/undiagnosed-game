# 시즌 1 썸네일

제작자가 승인한 `UNDIAGNOSED_Season1_Thumbnails.zip`의 `case001.png`부터 `case010.png`까지를 `cases/catalog.json`의 `case-001`부터 `case-010`까지 각각 연결한다. 카드 순서나 난이도 표시를 바꿔도 연결은 증례 ID를 따른다.

## 원본과 배포 파일

원본 PNG 10장은 제작자가 제공한 ZIP 그대로 `UNDIAGNOSED_Season1_Thumbnails_Originals.zip`에 보관한다. 승인 원본의 SHA-256은 `57fcaedb83006860f73e4290b3b3cee82a7d4471ab446847425f34fd24753300`이다. 원본 ZIP은 배포용 Git 자산과 웹·Windows 패키지 외부에 보관한다.

| 리소스 | 개수 | 총 용량 |
| --- | ---: | ---: |
| 승인 PNG 원본 | 10 | 20,913,465바이트 |
| 480 × 270 WebP | 10 | 234,242바이트 |
| 960 × 540 WebP | 10 | 649,182바이트 |

배포 파일은 `assets/season-1/thumbnails/`에 둔다. 아래 명령에서 `originals`는 승인 ZIP을 푼 디렉터리다. 종횡비를 유지해 축소하고 16:9 캔버스에 가운데 맞춘다. 기존 픽셀을 잘라내지 않으며, 원본 종횡비에서 발생하는 여백은 가로 또는 세로 한 픽셀 이내다.

```bash
for original in originals/case{001..010}.png; do
  case_name=$(basename "$original" .png)
  for width in 480 960; do
    height=$((width * 9 / 16))
    suffix=
    if [ "$width" = 960 ]; then suffix=-960; fi
    magick "$original" -colorspace sRGB -filter Lanczos -resize "${width}x${height}" \
      -gravity center -background '#101c29' -extent "${width}x${height}" -strip \
      -define webp:method=6 -define webp:use-sharp-yuv=true -quality 88 \
      "assets/season-1/thumbnails/${case_name}${suffix}.webp"
  done
done
```

## 카드 표시와 해금

- 브라우저가 카드 너비와 픽셀 밀도에 맞춰 WebP 크기를 선택한다. 지연 로딩과 비동기 디코딩을 사용하고, 이미지 로딩 전에도 카드 안에 16:9 영역을 확보한다. 이미지 요청에 실패하면 기존 증례 제목과 선택 기능을 유지한다.
- 잠긴 카드의 이미지는 어두운 흑백으로 표시하고 가운데에 자물쇠를 둔다. 기존 진료 결과와 저장된 해금 상태에 따라 EMR 신규 환자 배정 팝업과 효과음이 재생된다. 최초 배정된 카드가 보이고 이미지가 준비되면 자물쇠를 제거하고 1.5초 동안 컬러로 전환한다. 동작 줄이기 설정에서는 즉시 컬러로 바뀐다.
- `node --test tests/core.test.cjs tests/case-flow.test.cjs`로 증례 ID별 파일 연결과 시즌 1 패키지 구성을 확인한다. `tests/browser-season-flow.cjs`는 데스크톱과 모바일에서 전체 이미지, 중앙 자물쇠, 이미지 오류 시 대체 표시 및 최초 해금 연출을 검증한다. 번들 Windows x64 실행 검증은 `node desktop/test/windows-package.cjs --season-1`에서 수행한다.
