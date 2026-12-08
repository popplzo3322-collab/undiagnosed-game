/* Original CASE 007 authored content. */
const H=[
 ["평소 질환과 복용약","제1형 당뇨가 있어요. 어제는 계속 토해서 밥도 못 먹었고, 밤에 맞는 인슐린도 건너뛰었어요."],
 ["최근 식사와 동행자 증상","어제 동료랑 제육덮밥을 먹었어요. 저녁부터 토했는데, 같이 먹은 동료는 괜찮대요."],
 ["복통과 구토 양상","명치가 먼저 불편했고 이제는 배 전체가 아파요. 물만 마셔도 토했어요. 설사는 없었어요."],
 ["최근 갈증과 소변 변화","토하기 이틀 전부터 목이 말랐어요. 새벽에도 소변 보러 몇 번이나 깼고요."],
 ["숨이 차기 시작한 시점","배가 아프고 토한 다음부터요. 기침은 없어요. 계속 크게 쉬어야 하는 느낌이에요."]
];

const X=[
 {title:"기본 혈액검사",desc:"CBC·혈당·전해질·신장기능",type:"blood"},
 {title:"복부 진찰",desc:"압통의 위치와 복막 자극 소견",type:"exam"},
 {title:"정맥혈가스·혈중 케톤 검사",desc:"산염기 상태와 혈중 케톤 측정",type:"gas"},
 {title:"흉부 X-ray",desc:"호흡곤란의 흉부 원인 평가",type:"xray"},
 {title:"혈중 리파아제",desc:"췌장 효소 측정",type:"lipase"},
 {title:"전해질 재검",desc:"혈중 전해질의 변화 확인",type:"repeat",cost:1},
 {title:"치료 반응 재평가",desc:"혈당·칼륨·pH·혈중 케톤 추세",type:"response",cost:1},
 {title:"심전도(ECG/EKG)",desc:"심박동의 리듬과 전기적 변화 확인",type:"ecg",cost:2}
];

const T=[
 {title:"정맥 수액 시작",desc:"정맥 수액 투여",key:"fluid"},
 {title:"수액 및 전해질 보충",desc:"검사 결과에 맞춰 수액과 전해질 투여",key:"replace"},
 {title:"인슐린 치료 시작",desc:"인슐린 투여",key:"insulin",cost:1},
 {title:"항구토제 투여",desc:"구역·구토 조절",key:"antiemetic"},
 {title:"인슐린 중단·칼륨 보충 및 심전도 감시",desc:"투여 중단 및 전해질 이상에 대한 응급 대응",key:"rescue",cost:2},
 {title:"인슐린 치료 재개",desc:"전해질 재검과 심장 리듬을 확인한 뒤 치료 재개",key:"restart",cost:1}
];
