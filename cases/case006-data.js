/* Original CASE 006 authored content. */
const H=[["통증 양상","진통제를 맞고 잠깐 나았지만, 지금은 가만히 있어도 더 아파요."]];

const X=[
 {title:"하지 진찰",desc:"종아리 긴장도 및 움직임에 따른 통증",type:"exam",cost:4},
 {title:"신경·혈관 재평가",desc:"맥박·감각·운동 기능",type:"neuro"},
 {title:"기본 혈액검사",desc:"CBC·전해질·신장기능·CK",type:"blood"},
 {title:"X-ray 재촬영",desc:"골절 정렬 평가",type:"xray"},
 {title:"구획압 측정",desc:"구획압과 이완기 혈압 비교",type:"pressure",cost:4}
];

const T=[
 {title:"추가 진통",desc:"통증 조절",key:"analgesia",cost:2},
 {title:"외부 압박 해제",desc:"부목과 붕대의 압박을 풀고 재평가",key:"release",cost:2},
 {title:"응급 정형외과 평가",desc:"외상 전문의에게 평가 의뢰",key:"consult",cost:4},
 {title:"응급 근막절개술 결정",desc:"정형외과와 응급 감압 수술 진행",key:"surgery",cost:0}
];
