# Every measure at every bookmark

From `scripts/atlas-table.mjs` over the JSON in this folder. Software rendering (SwiftShader), production builds, base and branch measured one after the other at each bookmark. `step0-base.json` is the baseline taken before any work began.

## As shipped to a machine with no card: base, then this branch

### 1440 by 900

| View | Measure | base-shipped | branch-shipped |
| --- | --- | ---: | ---: |
| Whole island | Frame on the card, ms | 220.2 | 208.7 (-5%) |
|  | Draw calls | 98 | 98 (+0%) |
|  | Triangles | 874,232 | 841,068 (-4%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 75.8 | 58.3 (-23%) |
|  | First frame, ms | 1,480 | 1,527 (+3%) |
|  | Pan: frame on the card, ms | 191.1 | 175.9 (-8%) |
|  | Pan: between frames, ms | 383.4 | 333.4 (-13%) |
|  | Pan: longest script, ms | 4.7 | 3.6 (-23%) |
| Village from 220 East | Frame on the card, ms | 354.7 | 203.3 (-43%) |
|  | Draw calls | 82 | 81 (-1%) |
|  | Triangles | 1,383,906 | 1,057,236 (-24%) |
|  | Shader programs | 19 | 25 (+32%) |
|  | Textures | 12 | 11 (-8%) |
|  | Card memory, MB (estimate) | 113.3 | 65.2 (-42%) |
|  | First frame, ms | 1,928 | 1,947 (+1%) |
|  | Pan: frame on the card, ms | 345.3 | 200.8 (-42%) |
|  | Pan: between frames, ms | 833.3 | 416.3 (-50%) |
|  | Pan: longest script, ms | 40 | 31.7 (-21%) |
| Walk on East Davis | Frame on the card, ms | 375.4 | 161.4 (-57%) |
|  | Draw calls | 87 | 69 (-21%) |
|  | Triangles | 2,959,860 | 936,364 (-68%) |
|  | Shader programs | 18 | 19 (+6%) |
|  | Textures | 12 | 12 (+0%) |
|  | Card memory, MB (estimate) | 111.2 | 61 (-45%) |
|  | First frame, ms | 1,928 | 1,947 (+1%) |
|  | Pan: frame on the card, ms | 384.7 | 185.1 (-52%) |
|  | Pan: between frames, ms | 966.6 | 366.5 (-62%) |
|  | Pan: longest script, ms | 40.4 | 45.8 (+13%) |
| Marina basin | Frame on the card, ms | 173.6 | 148.6 (-14%) |
|  | Draw calls | 48 | 48 (+0%) |
|  | Triangles | 854,802 | 877,850 (+3%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 75.4 | 58.9 (-22%) |
|  | First frame, ms | 2,246 | 1,986 (-12%) |
|  | Pan: frame on the card, ms | 143.1 | 143.7 (+0%) |
|  | Pan: between frames, ms | 233.3 | 249.3 (+7%) |
|  | Pan: longest script, ms | 95.9 | 30.1 (-69%) |
| Residential street | Frame on the card, ms | 232.5 | 157.2 (-32%) |
|  | Draw calls | 45 | 45 (+0%) |
|  | Triangles | 876,802 | 903,574 (+3%) |
|  | Shader programs | 15 | 26 (+73%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 76.6 | 60.4 (-21%) |
|  | First frame, ms | 1,942 | 1,462 (-25%) |
|  | Pan: frame on the card, ms | 242.6 | 177 (-27%) |
|  | Pan: between frames, ms | 533.1 | 349.8 (-34%) |
|  | Pan: longest script, ms | 95.8 | 29.1 (-70%) |
| The island in 1952 | Frame on the card, ms | 117.1 | 111.2 (-5%) |
|  | Draw calls | 13 | 13 (+0%) |
|  | Triangles | 34,125 | 34,125 (+0%) |
|  | Shader programs | 6 | 6 (+0%) |
|  | Textures | 11 | 11 (+0%) |
|  | Card memory, MB (estimate) | 64.8 | 40.8 (-37%) |
|  | First frame, ms | 1,256 | 1,291 (+3%) |
|  | Pan: frame on the card, ms | 101.4 | 90.2 (-11%) |
|  | Pan: between frames, ms | 116.2 | 90.5 (-22%) |
|  | Pan: longest script, ms | 8.4 | 28.6 (+240%) |

### 390 by 844

| View | Measure | base-shipped | branch-shipped |
| --- | --- | ---: | ---: |
| Whole island | Frame on the card, ms | 151.7 | 104.5 (-31%) |
|  | Draw calls | 98 | 98 (+0%) |
|  | Triangles | 874,232 | 841,068 (-4%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 40.7 | 35.7 (-12%) |
|  | First frame, ms | 1,568 | 1,613 (+3%) |
|  | Pan: frame on the card, ms | 136.1 | 70.6 (-48%) |
|  | Pan: between frames, ms | 216.7 | 70.7 (-67%) |
|  | Pan: longest script, ms | 3.5 | 25.8 (+637%) |
| Village from 220 East | Frame on the card, ms | 243 | 114.3 (-53%) |
|  | Draw calls | 82 | 81 (-1%) |
|  | Triangles | 1,383,906 | 1,057,236 (-24%) |
|  | Shader programs | 19 | 25 (+32%) |
|  | Textures | 12 | 11 (-8%) |
|  | Card memory, MB (estimate) | 78.2 | 42.5 (-46%) |
|  | First frame, ms | 1,807 | 1,759 (-3%) |
|  | Pan: frame on the card, ms | 235.9 | 78.2 (-67%) |
|  | Pan: between frames, ms | 516.6 | 78.4 (-85%) |
|  | Pan: longest script, ms | 4.1 | 7.7 (+88%) |
| Walk on East Davis | Frame on the card, ms | 272.9 | 94.9 (-65%) |
|  | Draw calls | 87 | 69 (-21%) |
|  | Triangles | 2,959,860 | 936,364 (-68%) |
|  | Shader programs | 18 | 19 (+6%) |
|  | Textures | 12 | 12 (+0%) |
|  | Card memory, MB (estimate) | 73 | 37.2 (-49%) |
|  | First frame, ms | 1,788 | 1,905 (+7%) |
|  | Pan: frame on the card, ms | 258.6 | 85.8 (-67%) |
|  | Pan: between frames, ms | 599.9 | 85.8 (-86%) |
|  | Pan: longest script, ms | 17.8 | 18 (+1%) |
| Marina basin | Frame on the card, ms | 128.2 | 83.1 (-35%) |
|  | Draw calls | 47 | 47 (+0%) |
|  | Triangles | 848,771 | 871,819 (+3%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 39.7 | 35.5 (-11%) |
|  | First frame, ms | 1,814 | 1,763 (-3%) |
|  | Pan: frame on the card, ms | 100.5 | 58.2 (-42%) |
|  | Pan: between frames, ms | 100.7 | 58.4 (-42%) |
|  | Pan: longest script, ms | 18.3 | 15 (-18%) |
| Residential street | Frame on the card, ms | 154 | 81.7 (-47%) |
|  | Draw calls | 43 | 43 (+0%) |
|  | Triangles | 854,690 | 832,442 (-3%) |
|  | Shader programs | 15 | 26 (+73%) |
|  | Textures | 9 | 13 (+44%) |
|  | Card memory, MB (estimate) | 40.5 | 36.2 (-11%) |
|  | First frame, ms | 1,387 | 1,336 (-4%) |
|  | Pan: frame on the card, ms | 149 | 59.3 (-60%) |
|  | Pan: between frames, ms | 250.1 | 59.3 (-76%) |
|  | Pan: longest script, ms | 34.2 | 28.6 (-16%) |
| The island in 1952 | Frame on the card, ms | 58.2 | 35 (-40%) |
|  | Draw calls | 13 | 13 (+0%) |
|  | Triangles | 34,125 | 34,125 (+0%) |
|  | Shader programs | 6 | 6 (+0%) |
|  | Textures | 11 | 11 (+0%) |
|  | Card memory, MB (estimate) | 29.7 | 22.8 (-23%) |
|  | First frame, ms | 1,205 | 1,189 (-1%) |
|  | Pan: frame on the card, ms | 54.2 | 34.7 (-36%) |
|  | Pan: between frames, ms | 54.6 | 35 (-36%) |
|  | Pan: longest script, ms | 3.8 | 17.1 (+350%) |

### Script sent for /explore

| Run | Scripts | Bytes | Gzipped | Scene chunks, gzipped |
| --- | ---: | ---: | ---: | ---: |
| base-shipped | 35 | 5,023,624 | 1,102,940 | 158,355 |
| branch-shipped | 35 | 5,063,610 | 1,115,554 | 161,242 |

## Held at the full level: base, then this branch

### 1440 by 900

| View | Measure | base-full | branch-full |
| --- | --- | ---: | ---: |
| Whole island | Frame on the card, ms | 214.3 | 219.9 (+3%) |
|  | Draw calls | 98 | 98 (+0%) |
|  | Triangles | 874,232 | 841,068 (-4%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 75.8 | 82.4 (+9%) |
|  | First frame, ms | 1,671 | 1,930 (+15%) |
|  | Pan: frame on the card, ms | 186.8 | 163.6 (-12%) |
|  | Pan: between frames, ms | 187.6 | 163.1 (-13%) |
|  | Pan: longest script, ms | 28.8 | 22.8 (-21%) |
| Village from 220 East | Frame on the card, ms | 447.1 | 370.3 (-17%) |
|  | Draw calls | 98 | 97 (-1%) |
|  | Triangles | 2,191,522 | 1,309,552 (-40%) |
|  | Shader programs | 19 | 26 (+37%) |
|  | Textures | 12 | 12 (+0%) |
|  | Card memory, MB (estimate) | 113.3 | 90.4 (-20%) |
|  | First frame, ms | 2,113 | 2,126 (+1%) |
|  | Pan: frame on the card, ms | 423.1 | 269.1 (-36%) |
|  | Pan: between frames, ms | 422.9 | 268.3 (-37%) |
|  | Pan: longest script, ms | 103.4 | 63.5 (-39%) |
| Walk on East Davis | Frame on the card, ms | 836.8 | 760.9 (-9%) |
|  | Draw calls | 140 | 137 (-2%) |
|  | Triangles | 4,457,404 | 2,205,064 (-51%) |
|  | Shader programs | 38 | 42 (+11%) |
|  | Textures | 20 | 22 (+10%) |
|  | Card memory, MB (estimate) | 231.9 | 208.7 (-10%) |
|  | First frame, ms | 1,933 | 1,936 (+0%) |
|  | Pan: frame on the card, ms | 868.7 | 755.5 (-13%) |
|  | Pan: between frames, ms | 867.5 | 754.6 (-13%) |
|  | Pan: longest script, ms | 35.8 | 36.6 (+2%) |
| Marina basin | Frame on the card, ms | 196.8 | 183.7 (-7%) |
|  | Draw calls | 62 | 62 (+0%) |
|  | Triangles | 1,062,706 | 940,448 (-12%) |
|  | Shader programs | 16 | 27 (+69%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 75.4 | 84 (+11%) |
|  | First frame, ms | 2,058 | 1,930 (-6%) |
|  | Pan: frame on the card, ms | 170.5 | 143.6 (-16%) |
|  | Pan: between frames, ms | 170.2 | 143.6 (-16%) |
|  | Pan: longest script, ms | 100.7 | 31 (-69%) |
| Residential street | Frame on the card, ms | 296.2 | 247.4 (-16%) |
|  | Draw calls | 55 | 55 (+0%) |
|  | Triangles | 1,364,174 | 1,106,326 (-19%) |
|  | Shader programs | 15 | 27 (+80%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 76.6 | 85.4 (+11%) |
|  | First frame, ms | 2,143 | 1,832 (-15%) |
|  | Pan: frame on the card, ms | 292.6 | 187.4 (-36%) |
|  | Pan: between frames, ms | 292.7 | 187.6 (-36%) |
|  | Pan: longest script, ms | 67 | 66.2 (-1%) |
| The island in 1952 | Frame on the card, ms | 125.9 | 105.5 (-16%) |
|  | Draw calls | 12 | 13 (+8%) |
|  | Triangles | 34,119 | 34,125 (+0%) |
|  | Shader programs | 6 | 6 (+0%) |
|  | Textures | 11 | 11 (+0%) |
|  | Card memory, MB (estimate) | 64.8 | 64.8 (+0%) |
|  | First frame, ms | 1,213 | 1,231 (+1%) |
|  | Pan: frame on the card, ms | 103.7 | 95.2 (-8%) |
|  | Pan: between frames, ms | 104.1 | 95.5 (-8%) |
|  | Pan: longest script, ms | 27.7 | 32.7 (+18%) |

### 390 by 844

| View | Measure | base-full | branch-full |
| --- | --- | ---: | ---: |
| Whole island | Frame on the card, ms | 145.5 | 155.5 (+7%) |
|  | Draw calls | 98 | 98 (+0%) |
|  | Triangles | 874,232 | 841,068 (-4%) |
|  | Shader programs | 16 | 26 (+63%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 40.7 | 47.4 (+16%) |
|  | First frame, ms | 1,370 | 1,608 (+17%) |
|  | Pan: frame on the card, ms | 131.5 | 112.5 (-14%) |
|  | Pan: between frames, ms | 131.7 | 112.5 (-15%) |
|  | Pan: longest script, ms | 22.8 | 24.5 (+7%) |
| Village from 220 East | Frame on the card, ms | 314.7 | 234.1 (-26%) |
|  | Draw calls | 98 | 97 (-1%) |
|  | Triangles | 2,021,978 | 1,261,346 (-38%) |
|  | Shader programs | 19 | 26 (+37%) |
|  | Textures | 12 | 12 (+0%) |
|  | Card memory, MB (estimate) | 78.2 | 55.3 (-29%) |
|  | First frame, ms | 1,997 | 2,046 (+2%) |
|  | Pan: frame on the card, ms | 300.1 | 178.5 (-41%) |
|  | Pan: between frames, ms | 300.1 | 177.7 (-41%) |
|  | Pan: longest script, ms | 20.6 | 15.8 (-23%) |
| Walk on East Davis | Frame on the card, ms | 268.5 | 196.3 (-27%) |
|  | Draw calls | 87 | 85 (-2%) |
|  | Triangles | 2,959,860 | 1,422,558 (-52%) |
|  | Shader programs | 18 | 21 (+17%) |
|  | Textures | 12 | 14 (+17%) |
|  | Card memory, MB (estimate) | 73 | 49.8 (-32%) |
|  | First frame, ms | 1,895 | 1,935 (+2%) |
|  | Pan: frame on the card, ms | 259.1 | 186.4 (-28%) |
|  | Pan: between frames, ms | 259.1 | 186 (-28%) |
|  | Pan: longest script, ms | 16.9 | 22.9 (+36%) |
| Marina basin | Frame on the card, ms | 149.6 | 135.9 (-9%) |
|  | Draw calls | 61 | 61 (+0%) |
|  | Triangles | 1,010,979 | 920,179 (-9%) |
|  | Shader programs | 16 | 27 (+69%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 39.7 | 48.2 (+21%) |
|  | First frame, ms | 1,816 | 1,749 (-4%) |
|  | Pan: frame on the card, ms | 118.3 | 93.3 (-21%) |
|  | Pan: between frames, ms | 118.3 | 93.1 (-21%) |
|  | Pan: longest script, ms | 22.7 | 19.1 (-16%) |
| Residential street | Frame on the card, ms | 196.5 | 155.1 (-21%) |
|  | Draw calls | 53 | 53 (+0%) |
|  | Triangles | 1,263,938 | 1,002,010 (-21%) |
|  | Shader programs | 15 | 27 (+80%) |
|  | Textures | 9 | 14 (+56%) |
|  | Card memory, MB (estimate) | 40.5 | 48.7 (+20%) |
|  | First frame, ms | 1,377 | 1,424 (+3%) |
|  | Pan: frame on the card, ms | 191.9 | 127 (-34%) |
|  | Pan: between frames, ms | 192 | 126.8 (-34%) |
|  | Pan: longest script, ms | 33.9 | 43.2 (+27%) |
| The island in 1952 | Frame on the card, ms | 64.1 | 56.2 (-12%) |
|  | Draw calls | 12 | 13 (+8%) |
|  | Triangles | 34,119 | 34,125 (+0%) |
|  | Shader programs | 6 | 6 (+0%) |
|  | Textures | 11 | 11 (+0%) |
|  | Card memory, MB (estimate) | 29.7 | 29.7 (+0%) |
|  | First frame, ms | 1,187 | 1,216 (+2%) |
|  | Pan: frame on the card, ms | 55.3 | 51.4 (-7%) |
|  | Pan: between frames, ms | 56.1 | 51.6 (-8%) |
|  | Pan: longest script, ms | 9.6 | 4.4 (-54%) |

### Script sent for /explore

| Run | Scripts | Bytes | Gzipped | Scene chunks, gzipped |
| --- | ---: | ---: | ---: | ---: |
| base-full | 35 | 5,025,264 | 1,104,347 | 158,492 |
| branch-full | 35 | 5,063,610 | 1,115,554 | 161,242 |
