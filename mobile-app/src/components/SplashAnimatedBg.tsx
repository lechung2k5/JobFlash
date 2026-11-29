import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

const SPLASH_SVG = `<svg width="100%" height="100%" viewBox="0 0 1024 1536" preserveAspectRatio="xMidYMid slice" fill="none" xmlns="http://www.w3.org/2000/svg">
<style>
@keyframes kf_Vector_2_opacity_0 {
  0% { animation-timing-function: ease-in-out; opacity: 0.12; }
  52.94% { animation-timing-function: linear; opacity: 0.26; }
  94.12% { animation-timing-function: linear; opacity: 0.26; }
  100% { opacity: 0.26; }
}
#Vector_2 { animation: kf_Vector_2_opacity_0 3.4s linear infinite; }
@keyframes kf_top-ribbons_transform_0 {
  0% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateX(-12px) translateY(-22px); }
  50% { transform: translateX(0px) translateY(0px); }
  100% { transform: translateX(0px) translateY(0px); }
}
#top-ribbons { transform-origin: 0 0; animation: kf_top-ribbons_transform_0 3.4s linear infinite; }
@keyframes kf_Vector_3_transform_0 {
  0%, 1.18% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-40px) translate(354px, 225px) scale(1.055) translate(-354px, -225px); }
  28.82%, 100% { transform: translateY(0px) translate(354px, 225px) scale(1) translate(-354px, -225px); }
}
@keyframes kf_Vector_3_opacity_0 {
  0%, 1.18% { opacity: 0; }
  15%, 100% { opacity: 1; }
}
#Vector_3 { transform-origin: 0 0; animation: kf_Vector_3_transform_0 3.4s linear infinite, kf_Vector_3_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_4_transform_0 {
  0%, 3.09% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-47px) translate(293px, 213px) scale(1.055) translate(-293px, -213px); }
  30.74%, 100% { transform: translateY(0px) translate(293px, 213px) scale(1) translate(-293px, -213px); }
}
@keyframes kf_Vector_4_opacity_0 {
  0%, 3.09% { opacity: 0; }
  16.91%, 100% { opacity: 0.65; }
}
#Vector_4 { transform-origin: 0 0; animation: kf_Vector_4_transform_0 3.4s linear infinite, kf_Vector_4_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_5_transform_0 {
  0%, 5% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-54px) translate(195px, 187.5px) scale(1.055) translate(-195px, -187.5px); }
  32.65%, 100% { transform: translateY(0px) translate(195px, 187.5px) scale(1) translate(-195px, -187.5px); }
}
@keyframes kf_Vector_5_opacity_0 {
  0%, 5% { opacity: 0; }
  18.82%, 100% { opacity: 0.62; }
}
#Vector_5 { transform-origin: 0 0; animation: kf_Vector_5_transform_0 3.4s linear infinite, kf_Vector_5_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_6_transform_0 {
  0%, 6.91% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-56px) translate(288.5px, 211px) scale(1.055) translate(-288.5px, -211px); }
  34.56%, 100% { transform: translateY(5px) translate(288.5px, 211px) scale(1) translate(-288.5px, -211px); }
}
@keyframes kf_Vector_6_opacity_0 {
  0%, 6.91% { opacity: 0; }
  20.74%, 100% { opacity: 0.78; }
}
#Vector_6 { transform-origin: 0 0; animation: kf_Vector_6_transform_0 3.4s linear infinite, kf_Vector_6_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_7_transform_0 {
  0%, 8.82% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-68px) translate(380px, 257px) scale(1.055) translate(-380px, -257px); }
  36.47%, 100% { transform: translateY(0px) translate(380px, 257px) scale(1) translate(-380px, -257px); }
}
@keyframes kf_Vector_7_opacity_0 {
  0%, 8.82% { opacity: 0; }
  22.65%, 100% { opacity: 1; }
}
#Vector_7 { transform-origin: 0 0; animation: kf_Vector_7_transform_0 3.4s linear infinite, kf_Vector_7_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_8_transform_0 {
  0%, 10.74% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-75px) translate(421px, 235px) scale(1.055) translate(-421px, -235px); }
  38.38%, 100% { transform: translateY(0px) translate(421px, 235px) scale(1) translate(-421px, -235px); }
}
@keyframes kf_Vector_8_opacity_0 {
  0%, 10.74% { opacity: 0; }
  24.56%, 100% { opacity: 0.9; }
}
#Vector_8 { transform-origin: 0 0; animation: kf_Vector_8_transform_0 3.4s linear infinite, kf_Vector_8_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_9_transform_0 {
  0%, 12.65% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(-82px) translate(337.5px, 226.5px) scale(1.055) translate(-337.5px, -226.5px); }
  40.29%, 100% { transform: translateY(0px) translate(337.5px, 226.5px) scale(1) translate(-337.5px, -226.5px); }
}
@keyframes kf_Vector_9_opacity_0 {
  0%, 12.65% { opacity: 0; }
  26.47%, 100% { opacity: 0.24; }
}
#Vector_9 { transform-origin: 0 0; animation: kf_Vector_9_transform_0 3.4s linear infinite, kf_Vector_9_opacity_0 3.4s linear infinite; }
@keyframes kf_city-horizon_transform_0 {
  0%, 11.18% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(1134px); }
  42.65%, 100% { transform: translateY(1120px); }
}
@keyframes kf_city-horizon_opacity_0 {
  0%, 11.18% { opacity: 0; }
  32.35%, 100% { opacity: 1; }
}
#city-horizon { transform-origin: 0 0; animation: kf_city-horizon_transform_0 3.4s linear infinite, kf_city-horizon_opacity_0 3.4s linear infinite; }
@keyframes kf_location-marker_opacity_0 {
  0%, 28.82% { opacity: 0; }
  33.53%, 100% { opacity: 1; }
}
#location-marker { animation: kf_location-marker_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_14_transform_0 {
  0%, 30% { transform: translateY(-110px) translate(42px, 117px) scaleX(0.87) scaleY(1.11) translate(-42px, -117px); }
  48.53% { transform: translateY(0px) translate(42px, 117px) scaleX(1.13) scaleY(0.88) translate(-42px, -117px); }
  55.88% { transform: translateY(-15px) translate(42px, 117px) scaleX(0.971) scaleY(1.034) translate(-42px, -117px); }
  62.65% { transform: translateY(0px) translate(42px, 117px) scaleX(1.035) scaleY(0.97) translate(-42px, -117px); }
  69.41% { transform: translateY(-3.5px) translate(42px, 117px) scaleX(1.019) scaleY(0.983) translate(-42px, -117px); }
  77.06%, 100% { transform: translateY(0px) translate(42px, 117px) scaleX(1) scaleY(1) translate(-42px, -117px); }
}
#Vector_14 { transform-origin: 0 0; animation: kf_Vector_14_transform_0 3.4s linear infinite; }
@keyframes kf_Vector_15_transform_0 {
  0%, 30% { transform: translateX(25px) translateY(-87px) translate(17px, 94px) scaleX(0.87) scaleY(1.11) translate(-17px, -94px); }
  48.53% { transform: translateX(25px) translateY(23px) translate(17px, 94px) scaleX(1.13) scaleY(0.88) translate(-17px, -94px); }
  55.88% { transform: translateX(25px) translateY(8px) translate(17px, 94px) scaleX(0.971) scaleY(1.034) translate(-17px, -94px); }
  62.65% { transform: translateX(25px) translateY(23px) translate(17px, 94px) scaleX(1.035) scaleY(0.97) translate(-17px, -94px); }
  69.41% { transform: translateX(25px) translateY(19.5px) translate(17px, 94px) scaleX(1.019) scaleY(0.983) translate(-17px, -94px); }
  77.06%, 100% { transform: translateX(25px) translateY(23px) translate(17px, 94px) scaleX(1) scaleY(1) translate(-17px, -94px); }
}
#Vector_15 { transform-origin: 0 0; animation: kf_Vector_15_transform_0 3.4s linear infinite; }
@keyframes kf_Vector_16_transform_0 {
  0%, 31.76% { transform: translateX(30px) translateY(116px) translate(12px, 4px) scaleX(1.9) scaleY(1.35) translate(-12px, -4px); }
  48.53% { transform: translateX(30px) translateY(116px) translate(12px, 4px) scaleX(1.15) scaleY(0.85) translate(-12px, -4px); }
  55.88% { transform: translateX(30px) translateY(116px) translate(12px, 4px) scaleX(1.4) scaleY(1.1) translate(-12px, -4px); }
  62.65%, 100% { transform: translateX(30px) translateY(116px) translate(12px, 4px) scaleX(1) scaleY(1) translate(-12px, -4px); }
}
@keyframes kf_Vector_16_opacity_0 {
  0% { opacity: 0; }
  31.76% { opacity: 0.1; }
  48.53% { opacity: 0.7; }
  55.88% { opacity: 0.4; }
  62.65%, 100% { opacity: 0.7; }
}
#Vector_16 { transform-origin: 0 0; animation: kf_Vector_16_transform_0 3.4s linear infinite, kf_Vector_16_opacity_0 3.4s linear infinite; }
@keyframes kf_bottom-ribbons_transform_0 {
  0% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(1118.488px); }
  52.94%, 100% { transform: translateY(1080.488px); }
}
#bottom-ribbons { transform-origin: 0 0; animation: kf_bottom-ribbons_transform_0 3.4s linear infinite; }
@keyframes kf_Vector_17_transform_0 {
  0%, 3.53% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(65px) translate(512px, 227.756px) scaleX(1.06) translate(-512px, -227.756px); }
  32.35%, 100% { transform: translateY(0px) translate(512px, 227.756px) scaleX(1) translate(-512px, -227.756px); }
}
@keyframes kf_Vector_17_opacity_0 { 0%, 3.53% { opacity: 0; } 18.24%, 100% { opacity: 1; } }
#Vector_17 { transform-origin: 0 0; animation: kf_Vector_17_transform_0 3.4s linear infinite, kf_Vector_17_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_18_transform_0 {
  0%, 5.44% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(126.005px) translate(512px, 200.253px) scaleX(1.06) translate(-512px, -200.253px); }
  34.26%, 100% { transform: translateY(55.005px) translate(512px, 200.253px) scaleX(1) translate(-512px, -200.253px); }
}
@keyframes kf_Vector_18_opacity_0 { 0%, 5.44% { opacity: 0; } 20.15%, 100% { opacity: 0.8; } }
#Vector_18 { transform-origin: 0 0; animation: kf_Vector_18_transform_0 3.4s linear infinite, kf_Vector_18_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_19_transform_0 {
  0%, 7.35% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(190.512px) translate(512px, 171px) scaleX(1.06) translate(-512px, -171px); }
  36.18%, 100% { transform: translateY(113.512px) translate(512px, 171px) scaleX(1) translate(-512px, -171px); }
}
@keyframes kf_Vector_19_opacity_0 { 0%, 7.35% { opacity: 0; } 22.06%, 100% { opacity: 0.78; } }
#Vector_19 { transform-origin: 0 0; animation: kf_Vector_19_transform_0 3.4s linear infinite, kf_Vector_19_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_20_transform_0 {
  0%, 9.26% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(288.512px) translate(512px, 125px) scaleX(1.06) translate(-512px, -125px); }
  38.09%, 100% { transform: translateY(205.512px) translate(512px, 125px) scaleX(1) translate(-512px, -125px); }
}
@keyframes kf_Vector_20_opacity_0 { 0%, 9.26% { opacity: 0; } 23.97%, 100% { opacity: 0.9; } }
#Vector_20 { transform-origin: 0 0; animation: kf_Vector_20_transform_0 3.4s linear infinite, kf_Vector_20_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_21_transform_0 {
  0%, 11.18% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(363.512px) translate(512px, 90.5px) scaleX(1.06) translate(-512px, -90.5px); }
  40%, 100% { transform: translateY(274.512px) translate(512px, 90.5px) scaleX(1) translate(-512px, -90.5px); }
}
@keyframes kf_Vector_21_opacity_0 { 0%, 11.18% { opacity: 0; } 25.88%, 100% { opacity: 1; } }
#Vector_21 { transform-origin: 0 0; animation: kf_Vector_21_transform_0 3.4s linear infinite, kf_Vector_21_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_22_transform_0 {
  0%, 13.09% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(270.512px) translate(512px, 93.593px) scaleX(1.06) translate(-512px, -93.593px); }
  41.91%, 100% { transform: translateY(175.512px) translate(512px, 93.593px) scaleX(1) translate(-512px, -93.593px); }
}
@keyframes kf_Vector_22_opacity_0 { 0%, 13.09% { opacity: 0; } 27.79%, 100% { opacity: 0.95; } }
#Vector_22 { transform-origin: 0 0; animation: kf_Vector_22_transform_0 3.4s linear infinite, kf_Vector_22_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_23_transform_0 {
  0%, 15% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(416.512px) translate(512px, 69.304px) scaleX(1.06) translate(-512px, -69.304px); }
  43.82%, 100% { transform: translateY(315.512px) translate(512px, 69.304px) scaleX(1) translate(-512px, -69.304px); }
}
@keyframes kf_Vector_23_opacity_0 { 0%, 15% { opacity: 0; } 29.71%, 100% { opacity: 0.8; } }
#Vector_23 { transform-origin: 0 0; animation: kf_Vector_23_transform_0 3.4s linear infinite, kf_Vector_23_opacity_0 3.4s linear infinite; }
@keyframes kf_Vector_24_transform_0 {
  0%, 16.91% { animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); transform: translateY(444.512px) translate(512px, 59px) scaleX(1.06) translate(-512px, -59px); }
  45.74%, 100% { transform: translateY(337.512px) translate(512px, 59px) scaleX(1) translate(-512px, -59px); }
}
@keyframes kf_Vector_24_opacity_0 { 0%, 16.91% { opacity: 0; } 31.62%, 100% { opacity: 0.42; } }
#Vector_24 { transform-origin: 0 0; animation: kf_Vector_24_transform_0 3.4s linear infinite, kf_Vector_24_opacity_0 3.4s linear infinite; }
</style>
<g id="splash_screen_background_only_vector_1" clip-path="url(#clip0_27_47)">
<g id="background" transform="translate(-100)">
<path id="Vector" transform="translate(100)" d="M1024 0H0V1536H1024V0Z" fill="url(#paint0_linear_27_47)"/>
<g id="Vector_2" opacity="0.228788" filter="url(#filter0_f_27_47)">
<path d="M240 520C372.548 520 480 403.594 480 260C480 116.406 372.548 0 240 0C107.452 0 0 116.406 0 260C0 403.594 107.452 520 240 520Z" fill="#C9E8FF"/>
</g>
</g>
<g id="top-ribbons">
<path id="Vector_3" d="M0 0H708C617 102 515 157 398 196C246 247 112 312 0 450V0Z" fill="url(#paint1_linear_27_47)"/>
<path id="Vector_4" opacity="0.65" d="M0 0H586C490 93 391 151 280 199C164 249 72 329 0 426V0Z" fill="#167DFF"/>
<path id="Vector_5" opacity="0.62" d="M0 0H390C302 87 210 160 124 230C74 271 33 326 0 375V0Z" fill="#C25AFF"/>
<path id="Vector_6" opacity="0.78" transform="translate(0 5)" d="M0 270C174 146 186.5 181 372.5 114L577 0C455 150 374.5 174 229.5 228C139.5 262 58 360 0 422V270Z" fill="#02BDF4"/>
<path id="Vector_7" d="M0 0H760C635 119 516 193 375 233C218 278 101 365 0 514V0Z" stroke="#EAF6FF" stroke-width="7"/>
<path id="Vector_8" opacity="0.9" d="M0 470C188 314 358 286 534 222C666 174 751 94 842 0" stroke="#C6E9FF" stroke-width="5"/>
<path id="Vector_9" opacity="0.24" d="M0 0H675C564 112 444 184 305 226C180 264 75 347 0 453V0Z" fill="url(#paint2_linear_27_47)"/>
</g>
<g id="city-horizon" transform="translate(0 1120)">
<path id="Vector_10" transform="translate(0 10)" d="M1024 0H0V190H1024V0Z" fill="url(#paint3_linear_27_47)"/>
<g id="Group" opacity="0.82" transform="translate(0 2)">
<path id="Vector_11" d="M0 143H78V90H108V143H132V65H169V143H195V27H243V143H269V75H307V143H332V45H375V143H400V71H434V143H461V0H512V143H540V52H577V143H602V82H637V143H664V38H710V143H736V65H773V143H799V88H833V143H858V51H899V143H924V85H960V143H985V63H1028V143H1052V101H1088V143H1113V188H0V143Z" fill="#C6DFFF"/>
</g>
<g id="Group_2" opacity="0.8" transform="translate(181)">
<path id="Vector_12" d="M0 84H8V101H0V84ZM0 110H8V127H0V110ZM143 58H151V75H143V58ZM143 85H151V102H143V85ZM323 0H331V18H323V0ZM323 28H331V46H323V28ZM465 52H473V69H465V52ZM465 79H473V96H465V79ZM631 44H639V61H631V44ZM631 71H639V88H631V71Z" fill="#EEF6FF"/>
</g>
<path id="Vector_13" opacity="0.499793" transform="translate(0 67)" d="M0 93C198 16 360 100 516 108C672 116 821 68 1024 0V178H0V93Z" fill="#D9E9FF"/>
</g>
<g id="location-marker" transform="translate(578 1101)">
<path id="Vector_14" d="M0 40C0 14 20 0 42 0C64 0 84 14 84 40C84 70 42 117 42 117C42 117 0 70 0 40Z" fill="#1685F8"/>
<path id="Vector_15" transform="translate(25 23)" d="M17 34C26.3888 34 34 26.3888 34 17C34 7.61116 26.3888 0 17 0C7.61116 0 0 7.61116 0 17C0 26.3888 7.61116 34 17 34Z" fill="white"/>
<path id="Vector_16" opacity="0.148491" transform="translate(30 116)" d="M12 8C18.6274 8 24 6.20914 24 4C24 1.79086 18.6274 0 12 0C5.37258 0 0 1.79086 0 4C0 6.20914 5.37258 8 12 8Z" fill="#7CB7FF"/>
</g>
<g id="bottom-ribbons" transform="translate(0 1080.49)">
<path id="Vector_17" d="M0 94.5119C145 183.512 278 223.512 415 227.512C568 231.512 710 159.512 842 67.5119C913 17.5119 970 -6.48807 1024 1.51193V455.512H0V94.5119Z" fill="#E9F2FF"/>
<path id="Vector_18" opacity="0.8" transform="translate(0 55.0054)" d="M0 114.507C173 201.507 307 224.507 461 220.507C632 216.507 776 136.507 905 49.5066C954 16.5066 992 -3.49344 1024 0.506555V400.507H0V114.507Z" fill="#D9E9FF"/>
<path id="Vector_19" opacity="0.78" transform="translate(0 113.512)" d="M0 118C183 209 345 220 505 203C682 184 840 101 1024 0V342H0V118Z" fill="url(#paint4_linear_27_47)"/>
<path id="Vector_20" opacity="0.9" transform="translate(0 205.512)" d="M0 120C210 204 396 201 578 169C748 139 880 59 1024 0V250H0V120Z" fill="url(#paint5_linear_27_47)"/>
<path id="Vector_21" transform="translate(0 274.512)" d="M0 103C220 177 430 169 617 139C790 111 917 44 1024 0V181H0V103Z" fill="url(#paint6_linear_27_47)"/>
<path id="Vector_22" opacity="0.95" transform="translate(0 175.512)" d="M0 120C200 204 385 196 560 167C735 138 850 91 1024 0" stroke="#F5FBFF" stroke-width="9"/>
<path id="Vector_23" opacity="0.8" transform="translate(0 315.512)" d="M0 96C232 154 425 145 620 115C815 85 888 36 1024 0" stroke="#B7E8FF" stroke-width="6"/>
<path id="Vector_24" opacity="0.42" transform="translate(0 337.512)" d="M0 118V80C170 122 350 125 530 102C710 79 850 34 1024 0V118H0Z" fill="#6752F2"/>
</g>
</g>
<defs>
<filter id="filter0_f_27_47" x="-64" y="-64" width="608" height="648" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feFlood flood-opacity="0" result="BackgroundImageFix"/>
<feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape"/>
<feGaussianBlur stdDeviation="32" result="effect1_foregroundBlur_27_47"/>
</filter>
<linearGradient id="paint0_linear_27_47" x1="0" y1="0" x2="1417.85" y2="945.231" gradientUnits="userSpaceOnUse">
<stop stop-color="white"/>
<stop offset="0.52" stop-color="#FBFCFF"/>
<stop offset="1" stop-color="#F1F4FF"/>
</linearGradient>
<linearGradient id="paint1_linear_27_47" x1="0" y1="0" x2="407.438" y2="641.035" gradientUnits="userSpaceOnUse">
<stop stop-color="#D75CFF"/>
<stop offset="0.38" stop-color="#7652F5"/>
<stop offset="0.72" stop-color="#1678FF"/>
<stop offset="1" stop-color="#04BFF5"/>
</linearGradient>
<linearGradient id="paint2_linear_27_47" x1="0" y1="0" x2="675" y2="0" gradientUnits="userSpaceOnUse">
<stop stop-color="#9D56F7"/>
<stop offset="0.5" stop-color="#0879FF"/>
<stop offset="1" stop-color="#C9E5FF"/>
</linearGradient>
<linearGradient id="paint3_linear_27_47" x1="0" y1="0" x2="0" y2="190" gradientUnits="userSpaceOnUse">
<stop stop-color="#B5D8FF" stop-opacity="0"/>
<stop offset="0.65" stop-color="#A9D0FF" stop-opacity="0.45"/>
<stop offset="1" stop-color="#D8E9FF" stop-opacity="0"/>
</linearGradient>
<linearGradient id="paint4_linear_27_47" x1="0" y1="0" x2="1024" y2="0" gradientUnits="userSpaceOnUse">
<stop stop-color="#6F70F7"/>
<stop offset="0.48" stop-color="#13C5F5"/>
<stop offset="1" stop-color="#6254F2"/>
</linearGradient>
<linearGradient id="paint5_linear_27_47" x1="0" y1="0" x2="1024" y2="0" gradientUnits="userSpaceOnUse">
<stop stop-color="#7E55F1"/>
<stop offset="0.48" stop-color="#21C5F5"/>
<stop offset="1" stop-color="#B74BF4"/>
</linearGradient>
<linearGradient id="paint6_linear_27_47" x1="0" y1="0" x2="1024" y2="0" gradientUnits="userSpaceOnUse">
<stop stop-color="#6F70F7"/>
<stop offset="0.48" stop-color="#13C5F5"/>
<stop offset="1" stop-color="#6254F2"/>
</linearGradient>
<clipPath id="clip0_27_47">
<rect width="1024" height="1536" fill="white"/>
</clipPath>
</defs>
</svg>`;

const SPLASH_HTML = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #F1F4FF; }
  svg { display: block; width: 100vw; height: 100vh; }
</style>
</head>
<body>${SPLASH_SVG}</body>
</html>`;

export default function SplashAnimatedBg() {
    if (Platform.OS === 'web') {
        return (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <div
                    style={{ width: '100%', height: '100%', overflow: 'hidden' }}
                    dangerouslySetInnerHTML={{ __html: SPLASH_SVG }}
                />
            </View>
        );
    }

    const { WebView } = require('react-native-webview');
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <WebView
                originWhitelist={['*']}
                source={{ html: SPLASH_HTML }}
                scrollEnabled={false}
                bounces={false}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                style={[StyleSheet.absoluteFill, { backgroundColor: '#F1F4FF' }]}
            />
        </View>
    );
}
