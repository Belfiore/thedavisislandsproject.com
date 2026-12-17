# Mapped blocks removed from the 2026 scene

Until this pass the 2026 scene drew every building around the Village from OpenStreetMap: the mapped outline, raised to its `height` tag, to its level count at 3.3 m a storey, or to 5 m when it had neither. None of those heights was measured, and most were far too tall. Inside the covered area (Bosphorous to Chippewa, Como to Channel) all of them are now removed for the present day. In their place the scene draws the buildings in `data/scene/buildings-2026.json`: City of Tampa outlines at their 2025 lidar heights.

202 mapped blocks were removed. 173 of the 185 whose middle lies in a real outline stood more than 2 m too tall. The three mapped forms of the Roy Jenkins Pool are kept: the pool is a landmark with its own model.

Station is metres south along East Davis from Bosphorous; offset is metres from the centreline, east positive.

| OSM way | Station | Offset | Was drawn at | From | Now | Measured height |
|---|---|---|---|---|---|---|
| 522963541 | -245 | -119 | 19.6 m | height tag | `city-244715` | 11.46 m |
| 522963213 | -244 | -2 | 10.3 m | height tag | `city-409867` | 3.11 m |
| 522963188 | -235 | -146 | 10.3 m | height tag | `city-70223` | 3.63 m |
| 522963204 | -229 | -38 | 14.1 m | height tag | `city-100457` | 6.86 m |
| 522963186 | -227 | -161 | 9.9 m | height tag | `city-316017` | 3.54 m |
| 522963552 | -219 | -174 | 9.8 m | height tag | `city-205303` | 3.38 m |
| 522963189 | -209 | -100 | 17.7 m | height tag | `city-652376` | 9.84 m |
| 522963197 | -209 | -30 | 18.3 m | height tag | `city-297779` | 2.91 m |
| 522963223 | -208 | 154 | 10.9 m | height tag | `osm-522963223` | 3.32 m |
| 522963477 | -196 | 126 | 10.8 m | height tag | `city-314360` | 3.88 m |
| 522963181 | -188 | -122 | 9.2 m | height tag | `city-440671` | 3.44 m |
| 522963529 | -186 | -90 | 16.1 m | height tag | `city-652381` | 7.57 m |
| 522963476 | -181 | 162 | 17 m | height tag | a City outline beside its middle | see the data file |
| 522963192 | -171 | -14 | 14.8 m | height tag | `city-164558` | 6.71 m |
| 522963207 | -167 | 130 | 8.6 m | height tag | `city-42133` | 3.56 m |
| 522963530 | -165 | -77 | 18.1 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522963535 | -162 | -124 | 13 m | height tag | a City outline beside its middle | see the data file |
| 522963165 | -157 | -173 | 9.4 m | height tag | `city-216128` | 3.65 m |
| 1099454338 | -157 | -104 | 5 m | default 5 m | `osm-1099454338` | 2.88 m |
| 522963179 | -151 | -69 | 13.5 m | height tag | `city-695535` | 6.79 m |
| 1099454340 | -149 | -103 | 5 m | default 5 m | `city-695532` | 3.16 m |
| 522963171 | -141 | -116 | 12.7 m | height tag | `city-440670` | 6.52 m |
| 522963176 | -138 | -65 | 12.8 m | height tag | `city-772042` | 5.94 m |
| 522963184 | -132 | 1 | 13.1 m | height tag | `city-160816` | 6.48 m |
| 522963167 | -128 | -108 | 18.1 m | height tag | `city-695531` | 3.11 m |
| 522963154 | -126 | -156 | 11.5 m | height tag | `city-317493` | 4.15 m |
| 522963166 | -124 | -89 | 8.6 m | height tag | `city-440666` | 3.49 m |
| 522963515 | -116 | 53 | 19.9 m | height tag | `city-176930` | 16.38 m |
| 522963160 | -115 | -101 | 13 m | height tag | `city-695530` | 6.85 m |
| 522963173 | -111 | -56 | 15.5 m | height tag | a City outline beside its middle | see the data file |
| 522963153 | -99 | -93 | 12.9 m | height tag | `city-695530` | 6.85 m |
| 522963516 | -98 | 16 | 13.2 m | height tag | a City outline beside its middle | see the data file |
| 522963533 | -84 | -86 | 13.2 m | height tag | `city-136362` | 4.27 m |
| 522963531 | -84 | -43 | 18.2 m | height tag | `city-742459` | 7.85 m |
| 522963175 | -75 | 58 | 12.3 m | height tag | `city-364736` | 5.32 m |
| 522963534 | -69 | -81 | 13.2 m | height tag | `city-395554` | 4.05 m |
| 522963525 | -67 | -35 | 16.2 m | height tag | `city-440656` | 8.54 m |
| 1099452180 | -65 | -64 | 5 m | default 5 m | `osm-1099452180` | 2.95 m |
| 1099452171 | -64 | -49 | 5 m | default 5 m | `city-440657` | 2.85 m |
| 522963164 | -64 | 20 | 18.2 m | height tag | `city-242207` | 5.82 m |
| 522963526 | -60 | -34 | 16.3 m | height tag | `city-440655` | 8.51 m |
| 1099452172 | -58 | -47 | 5 m | default 5 m | `city-440658` | 2.99 m |
| 522963127 | -56 | -155 | 9.6 m | height tag | `city-151649` | 3.22 m |
| 522963134 | -54 | -123 | 13.4 m | height tag | `city-142482` | 6.47 m |
| 522963527 | -53 | -33 | 16.3 m | height tag | `city-614866` | 8.63 m |
| 1099452173 | -51 | -44 | 5 m | default 5 m | `city-440659` | 2.89 m |
| 522963156 | -49 | 23 | 12.8 m | height tag | `city-301021` | 5.89 m |
| 522963532 | -47 | -73 | 12.9 m | height tag | `city-440665` | 7.17 m |
| 522963528 | -47 | -31 | 16.4 m | height tag | `city-614867` | 8.71 m |
| 1099452174 | -45 | -43 | 5 m | default 5 m | `city-440660` | 2.95 m |
| 522963524 | -41 | -30 | 16.3 m | height tag | `city-614868` | 8.71 m |
| 1099452175 | -40 | -43 | 5 m | default 5 m | `city-675389` | 2.94 m |
| 522963523 | -35 | -30 | 16.3 m | height tag | `city-440653` | 8.65 m |
| 1099452176 | -34 | -43 | 5 m | default 5 m | `city-440661` | 2.97 m |
| 522963151 | -34 | 27 | 12.6 m | height tag | `city-227115` | 5.81 m |
| 1099452177 | -28 | -43 | 5 m | default 5 m | `city-440662` | 2.96 m |
| 522963522 | -28 | -29 | 16.1 m | height tag | `city-440652` | 8.61 m |
| 1099452181 | -26 | -56 | 5 m | default 5 m | `osm-1099452181` | 2.98 m |
| 522963121 | -24 | -114 | 13.7 m | height tag | `city-364374` | 6.49 m |
| 522963113 | -23 | -149 | 10 m | height tag | `city-51916` | 3.22 m |
| 522963133 | -23 | -70 | 13 m | height tag | `city-80731` | 7.16 m |
| 522963555 | -22 | -171 | 10.9 m | height tag | `city-284154` | 9.79 m |
| 1099452178 | -21 | -43 | 5 m | default 5 m | `city-440663` | 3.03 m |
| 522963521 | -21 | -29 | 16.1 m | height tag | `city-440651` | 8.76 m |
| 522963146 | -17 | 27 | 12.5 m | height tag | `city-318723` | 5.82 m |
| 1099452179 | -14 | -43 | 5 m | default 5 m | `city-440664` | 3.09 m |
| 522963520 | -14 | -28 | 16 m | height tag | `city-440650` | 8.71 m |
| 522963140 | 17 | 70 | 13.3 m | height tag | `city-370885` | 6.57 m |
| 522963149 | 17 | 121 | 13.6 m | height tag | `city-343633` | 5.78 m |
| 522963097 | 18 | -156 | 12.9 m | height tag | `city-250619` | 6.43 m |
| 522963109 | 22 | -65 | 12.6 m | height tag | `osm-522963109` | 10.57 m |
| 522963091 | 32 | -159 | 17.8 m | height tag | `osm-522963091` | 12.77 m |
| 522963136 | 32 | 70 | 13.3 m | height tag | `city-136455` | 6.49 m |
| 522963102 | 33 | -119 | 15.2 m | height tag | `city-440644` | 6.04 m |
| 522962162 | 34 | 153 | 23.3 m | height tag | `city-440683` | 17.48 m |
| 522963129 | 45 | 68 | 18.2 m | height tag | `city-351374` | 5.73 m |
| 522963143 | 46 | 115 | 12.6 m | height tag | a City outline beside its middle | see the data file |
| 522963087 | 47 | -157 | 13 m | height tag | `city-331594` | 6.74 m |
| 522963088 | 48 | -141 | 11 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522963554 | 55 | -68 | 18.1 m | height tag | `city-382825` | 5.71 m |
| 522963125 | 56 | 70 | 12.6 m | height tag | `city-148604` | 6.27 m |
| 522962381 | 70 | -154 | 17.8 m | height tag | `city-10841` | 3.2 m |
| 522963128 | 70 | 114 | 12.1 m | height tag | `city-56498` | 6.16 m |
| 522963117 | 71 | 70 | 12.6 m | height tag | `city-131443` | 6.31 m |
| 522962156 | 71 | 149 | 11.5 m | height tag | `city-150355` | 5.33 m |
| 522963090 | 80 | -68 | 12.6 m | height tag | `city-440645` | 6.33 m |
| 522963093 | 80 | -56 | 8.4 m | height tag | `city-146356` | 3.12 m |
| 522963083 | 85 | 117 | 12.4 m | height tag | `city-440684` | 5.83 m |
| 522963663 | 86 | 151 | 14.7 m | height tag | `city-190458` | 5.49 m |
| 522963106 | 89 | 70 | 13.3 m | height tag | `city-370411` | 6.34 m |
| 522962901 | 98 | -64 | 12.5 m | height tag | `city-315391` | 6.27 m |
| 522963082 | 104 | 113 | 13.4 m | height tag | `city-421081` | 6.07 m |
| 522962153 | 104 | 156 | 13 m | height tag | `city-64047` | 6.03 m |
| 522962907 | 109 | -115 | 13.5 m | height tag | a City outline beside its middle | see the data file |
| 522962379 | 116 | -68 | 10.8 m | height tag | `city-79150` | 3.86 m |
| 522962382 | 123 | -152 | 11.9 m | height tag | `city-178327` | 8.5 m |
| 522962159 | 123 | 113 | 13.2 m | height tag | `city-325855` | 6.63 m |
| 522962151 | 123 | 157 | 13.4 m | height tag | `city-69877` | 6.39 m |
| 522963517 | 131 | 71 | 18.2 m | height tag | `city-388606` | 8.67 m |
| 522962357 | 147 | -115 | 18 m | height tag | `city-440646` | 3.17 m |
| 522962145 | 150 | 117 | 10.3 m | height tag | `city-50672` | 3.96 m |
| 522962148 | 150 | 151 | 10.6 m | height tag | `city-155215` | 3.95 m |
| 522962345 | 195 | -38 | 10.9 m | height tag | `osm-522962345` | 5.25 m |
| 522963241 | 196 | 116 | 14.2 m | height tag | `city-82471` | 6.48 m |
| 522962143 | 197 | 152 | 11.1 m | height tag | `osm-522962143` | 10.39 m |
| 522962319 | 201 | -160 | 9.9 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522962330 | 201 | -115 | 18 m | height tag | `city-272413` | 5.76 m |
| 522963057 | 201 | 64 | 10.2 m | height tag | a City outline beside its middle | see the data file |
| 522962321 | 202 | -145 | 10.7 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522962339 | 209 | -68 | 18.1 m | height tag | `city-211604` | 5.93 m |
| 522963047 | 216 | 115 | 10.8 m | height tag | `city-350207` | 3.96 m |
| 522963238 | 220 | 151 | 17.7 m | height tag | `city-695512` | 9.2 m |
| 522963694 | 224 | -153 | 17.8 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522962318 | 225 | -119 | 18 m | height tag | `city-323279` | 5.47 m |
| 522963054 | 228 | 65 | 17.9 m | height tag | `city-345851` | 2.98 m |
| 522963045 | 241 | 113 | 9.7 m | height tag | `city-304224` | 3.74 m |
| 522963046 | 242 | 151 | 18.2 m | height tag | `city-695511` | 11.05 m |
| 522963780 | 244 | 66 | 9.6 m | height tag | a City outline beside its middle | see the data file |
| 522962304 | 254 | -153 | 17.8 m | height tag | `city-374847` | 5.85 m |
| 522962305 | 254 | -118 | 18 m | height tag | `city-337900` | 6.02 m |
| 522963043 | 261 | 117 | 12 m | height tag | `city-175686` | 4.23 m |
| 522963044 | 261 | 153 | 10.6 m | height tag | `city-440680` | 3.66 m |
| 522963781 | 266 | 70 | 17.9 m | height tag | `city-181975` | 3.98 m |
| 522962313 | 270 | -68 | 18.1 m | height tag | `city-252762` | 6.11 m |
| 522963042 | 282 | 153 | 10.4 m | height tag | `city-695509` | 9.46 m |
| 522963041 | 283 | 117 | 15.3 m | height tag | `city-440678` | 6.64 m |
| 522963782 | 286 | 66 | 12.3 m | height tag | `city-695506` | 3.87 m |
| 522962266 | 301 | -153 | 10.9 m | height tag | `city-386541` | 4.01 m |
| 522963039 | 303 | 117 | 10.7 m | height tag | `city-234388` | 3.97 m |
| 522963040 | 304 | 155 | 9.8 m | height tag | `city-390465` | 3.93 m |
| 522963034 | 308 | 70 | 10.3 m | height tag | `city-127977` | 4.13 m |
| 522962283 | 310 | -68 | 16.3 m | height tag | `city-243695` | 8.43 m |
| 522962256 | 316 | -153 | 11 m | height tag | `city-340360` | 4.23 m |
| 522962274 | 316 | -115 | 18.2 m | height tag | `city-289206` | 6.04 m |
| 522963038 | 326 | 153 | 10.3 m | height tag | `city-764261` | 3.5 m |
| 522963036 | 327 | 116 | 11.2 m | height tag | `city-772021` | 3.83 m |
| 522963029 | 328 | 65 | 11.4 m | height tag | `city-772019` | 3.61 m |
| 522962246 | 331 | -154 | 18 m | height tag | `city-398531` | 3.25 m |
| 522963731 | 363 | -113 | 13.4 m | height tag | `city-108916` | 6.26 m |
| 522963015 | 365 | 65 | 10.1 m | height tag | `city-417307` | 3.92 m |
| 522963027 | 367 | 114 | 10 m | height tag | `city-17434` | 4.03 m |
| 522963031 | 367 | 154 | 10.2 m | height tag | `city-695490` | 3.77 m |
| 522963008 | 369 | 31 | 10 m | height tag | `city-772013` | 10.33 m |
| 522962259 | 370 | -28 | 10.4 m | height tag | `city-304681` | 3.96 m |
| 522963739 | 371 | -171 | 10.8 m | height tag | `city-134510` | 6.29 m |
| 522963740 | 371 | -165 | 10.9 m | height tag | `city-440615` | 6.26 m |
| 522963741 | 371 | -159 | 16 m | height tag | `city-172986` | 6.28 m |
| 522962251 | 371 | -42 | 8.9 m | height tag | `city-304681` | 3.96 m |
| 522963730 | 372 | -113 | 13.3 m | height tag | `city-440617` | 6.5 m |
| 522963735 | 373 | -144 | 13.7 m | height tag | `city-98622` | 3.79 m |
| 522963736 | 373 | -136 | 13.8 m | height tag | `city-440616` | 3.95 m |
| 522963011 | 375 | 57 | 8.4 m | height tag | `osm-522963011` | 3.46 m |
| 522963729 | 377 | -116 | 13.2 m | height tag | `city-178140` | 6.47 m |
| 522963022 | 383 | 126 | 18 m | height tag | `osm-522963022` | 2.64 m |
| 522963728 | 384 | -114 | 13.3 m | height tag | `city-440618` | 6.25 m |
| 522963024 | 384 | 150 | 11.8 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522963017 | 385 | 114 | 11 m | height tag | `city-394333` | 4.27 m |
| 522962999 | 390 | 28 | 10 m | height tag | `city-31558` | 7.76 m |
| 522963006 | 390 | 63 | 11.2 m | height tag | `osm-522963006` | 1.98 m |
| 522962245 | 391 | -27 | 10 m | height tag | `city-58957` | 4.15 m |
| 1099442234 | 392 | -38 | 5 m | default 5 m | `osm-1099442234` | 2.54 m |
| 522963733 | 395 | -116 | 10.6 m | height tag | `city-440610` | 3.68 m |
| 522962250 | 395 | -66 | 14.6 m | height tag | `city-374099` | 6.7 m |
| 522963734 | 404 | -118 | 9.2 m | height tag | `city-263475` | 3.65 m |
| 522963020 | 407 | 151 | 13.1 m | height tag | `city-367505` | 4.45 m |
| 522963013 | 408 | 116 | 10.3 m | height tag | `city-109257` | 4.01 m |
| 522963732 | 412 | -119 | 9.2 m | height tag | `city-440609` | 3.79 m |
| 522962985 | 412 | -27 | 10.1 m | height tag | `city-772001` | 4.18 m |
| 522962997 | 412 | 32 | 15.4 m | height tag | `city-37461` | 6.74 m |
| 522963783 | 414 | 70 | 12.8 m | height tag | `city-84517` | 3.83 m |
| 1099430254 | 416 | 57 | 5 m | default 5 m | `city-244529` | 2.61 m |
| 522962591 | 426 | -123 | 10 m | height tag | `city-78709` | 3.48 m |
| 522963004 | 427 | 118 | 10.7 m | height tag | `city-695489` | 3.77 m |
| 522963779 | 427 | 151 | 15.5 m | height tag | `city-375458` | 5.83 m |
| 522962990 | 433 | 30 | 10.1 m | height tag | `city-80523` | 3.71 m |
| 522962992 | 434 | 65 | 11 m | height tag | `city-695488` | 3.91 m |
| 522962569 | 435 | -173 | 15.7 m | height tag | `city-182847` | 8.53 m |
| 522963052 | 435 | -33 | 12.1 m | height tag | `city-23932` | 4.29 m |
| 522962575 | 442 | -127 | 13.1 m | height tag | `city-440608` | 6.75 m |
| 522962568 | 444 | -158 | 14.5 m | height tag | `city-771991` | 8.28 m |
| 522963002 | 448 | 151 | 9.4 m | height tag | `city-83912` | 3.7 m |
| 522963778 | 452 | 116 | 18.2 m | height tag | `city-330961` | 8.26 m |
| 522962974 | 454 | -28 | 10.1 m | height tag | `city-388590` | 8.4 m |
| 522962988 | 454 | 69 | 9.6 m | height tag | `city-174794` | 3.72 m |
| 522962983 | 456 | 35 | 16.3 m | height tag | `city-278243` | 8.81 m |
| 522962564 | 461 | -138 | 17.9 m | height tag | `city-114257` | 3.1 m |
| 522962571 | 465 | -117 | 12.1 m | height tag | `city-176768` | 6.18 m |
| 522962917 | 467 | -71 | 13.8 m | height tag | a City outline beside its middle | see the data file |
| 522962965 | 472 | -31 | 10.3 m | height tag | `city-771995` | 3.84 m |
| 522962979 | 473 | 31 | 9.7 m | height tag | `city-695486` | 3.66 m |
| 522962995 | 473 | 151 | 10.5 m | height tag | `city-159039` | 3.52 m |
| 522963784 | 475 | 70 | 11.9 m | height tag | `city-149033` | 9.98 m |
| 522963777 | 476 | 116 | 12.8 m | height tag | `city-695487` | 4.45 m |
| 1099431557 | 482 | 41 | 5 m | default 5 m | `osm-1099431557` | 3.57 m |
| 1099431558 | 483 | 56 | 5 m | default 5 m | nothing: no roof stands here in the 2025 lidar | — |
| 522962523 | 496 | -176 | 9.9 m | height tag | nothing: no roof stands here in the 2025 lidar | — |
| 522962953 | 496 | -29 | 10.2 m | height tag | `city-695485` | 8.9 m |
| 522962977 | 496 | 68 | 10.9 m | height tag | `city-275351` | 4.12 m |
| 522962967 | 497 | 36 | 9.8 m | height tag | `city-176617` | 3.8 m |
| 522962981 | 497 | 119 | 11.5 m | height tag | `city-331063` | 4.39 m |
| 1099430253 | 498 | 152 | 5 m | default 5 m | `city-83791` | 7.68 m |
| 522962521 | 504 | -163 | 9.6 m | height tag | `city-3299` | 3.2 m |
