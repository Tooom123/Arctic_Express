"""Track SOURCES: resolve candidate topics to canonical English Wikipedia articles (follows redirects, drops missing
pages) and writes data/benchmarks/trend-sources/candidates/<batch>.json for scripts/build-trend-sources.ts --candidates.
Excludes every trend id already present in the builder's CANDIDATES list or any trends.json under trend-sources/.
  python3 scripts/sources-candidates.py
"""
import json, re, glob, urllib.request, urllib.parse, sys, time

UA = "hindsight-benchmark-builder/0.1 (Arctic Express hackathon; research use)"
# (id, article, label, domain, tech)
B = {
 "time-2024-domains": [
  ("dubai-chocolate","Dubai_chocolate","Dubai chocolate","consumer",0),
  ("ray-ban-meta","Ray-Ban_Meta","Ray-Ban Meta smart glasses","hardware",1),
  ("erewhon","Erewhon_(grocery_store)","Erewhon smoothie","consumer",0),
  ("mpox-2024","2023–2024_mpox_epidemic","mpox clade Ib","health",0),
  ("oropouche","Oropouche_fever","Oropouche virus","health",0),
  ("h5n1-cattle","2024_H5N1_outbreak_in_dairy_cattle","H5N1 bird flu dairy cows","health",0),
  ("bryan-johnson","Bryan_Johnson","Bryan Johnson longevity Blueprint","health",0),
  ("retatrutide","Retatrutide","retatrutide","health",0),
  ("super-micro","Super_Micro_Computer","Supermicro stock","finance",0),
  ("trump-media","Trump_Media_&_Technology_Group","Trump Media DJT stock","finance",0),
  ("roaring-kitty","Keith_Gill","Roaring Kitty","finance",0),
  ("crowdstrike-outage","2024_CrowdStrike-related_IT_outages","CrowdStrike outage","finance",1),
  ("synapse-fintech","Synapse_Financial_Technologies","Synapse fintech collapse","finance",0),
  ("pump-fun","Pump.fun","pump.fun memecoins","crypto",1),
  ("polymarket","Polymarket","Polymarket","crypto",1),
  ("world-liberty","World_Liberty_Financial","World Liberty Financial","crypto",0),
  ("eclipse-2024","Solar_eclipse_of_April_8,_2024","April 2024 solar eclipse","science",0),
  ("may-2024-storm","May_2024_solar_storms","May 2024 aurora solar storm","science",0),
  ("willow-chip","Willow_processor","Google Willow quantum chip","science",1),
  ("neuralink","Neuralink","Neuralink implant","science",1),
  ("starliner-cft","Boeing_Crew_Flight_Test","Boeing Starliner astronauts","science",0),
  ("tsuchinshan-atlas","C/2023_A3_(Tsuchinshan–ATLAS)","comet Tsuchinshan-ATLAS","science",0),
  ("caitlin-clark","Caitlin_Clark","Caitlin Clark","sports",0),
  ("stephen-nedoroscik","Stephen_Nedoroscik","Stephen Nedoroscik pommel horse","sports",0),
  ("yusuf-dikec","Yusuf_Dikeç","Yusuf Dikec shooter","sports",0),
  ("lamine-yamal","Lamine_Yamal","Lamine Yamal","sports",0),
  ("paul-skenes","Paul_Skenes","Paul Skenes","sports",0),
  ("paul-tyson","Jake_Paul_vs._Mike_Tyson","Jake Paul Mike Tyson fight","sports",0),
  ("ilona-maher","Ilona_Maher","Ilona Maher","sports",0),
  ("willys-chocolate","Willy's_Chocolate_Experience","Willy's Chocolate Experience Glasgow","culture",0),
  ("luigi-mangione","Luigi_Mangione","Luigi Mangione","culture",0),
  ("brain-rot","Brain_rot","brain rot","culture",0),
  ("chill-guy","Chill_Guy","Chill Guy meme","culture",0),
  ("cowboy-carter","Cowboy_Carter","Beyonce Cowboy Carter","culture",0),
  ("ttpd","The_Tortured_Poets_Department","Tortured Poets Department","culture",0),
  ("a-bar-song","A_Bar_Song_(Tipsy)","Shaboozey A Bar Song","culture",0),
  ("million-dollar-baby-song","Million_Dollar_Baby_(Tommy_Richman_song)","Tommy Richman Million Dollar Baby","culture",0),
  ("benson-boone","Benson_Boone","Benson Boone Beautiful Things","culture",0),
  ("wicked-film","Wicked_(2024_film)","Wicked movie","film",0),
  ("deadpool-wolverine","Deadpool_&_Wolverine","Deadpool & Wolverine","film",0),
  ("megalopolis","Megalopolis_(film)","Megalopolis Coppola","film",0),
  ("joker-2","Joker:_Folie_à_Deux","Joker Folie a Deux","film",0),
  ("madame-web","Madame_Web_(film)","Madame Web","film",0),
  ("argylle","Argylle","Argylle movie","film",0),
  ("stellar-blade","Stellar_Blade","Stellar Blade","games",0),
  ("dragons-dogma-2","Dragon's_Dogma_2","Dragon's Dogma 2","games",0),
  ("marvel-rivals","Marvel_Rivals","Marvel Rivals","games",0),
  ("animal-well","Animal_Well","Animal Well","games",0),
  ("ufo-50","UFO_50","UFO 50","games",0),
  ("wuthering-waves","Wuthering_Waves","Wuthering Waves","games",0),
  ("zenless-zone-zero","Zenless_Zone_Zero","Zenless Zone Zero","games",0),
  ("foamstars","Foamstars","Foamstars","games",0),
  ("star-wars-outlaws","Star_Wars_Outlaws","Star Wars Outlaws","games",0),
  ("dragon-age-veilguard","Dragon_Age:_The_Veilguard","Dragon Age Veilguard","games",0),
  ("abiotic-factor","Abiotic_Factor","Abiotic Factor","games",0),
  ("gemini-chatbot","Gemini_(chatbot)","Google Gemini chatbot","ai",1),
  ("openai-o1","OpenAI_o1","OpenAI o1 Strawberry","ai",1),
  ("apple-intelligence","Apple_Intelligence","Apple Intelligence","ai",1),
  ("sb-1047","Safe_and_Secure_Innovation_for_Frontier_Artificial_Intelligence_Models_Act","SB 1047 AI bill","ai",1),
  ("kling","Kling_AI","Kling AI video","ai",1),
 ],
 "time-2023": [
  ("chatgpt","ChatGPT","ChatGPT","ai",1),("gpt-4","GPT-4","GPT-4","ai",1),("auto-gpt","AutoGPT","Auto-GPT","ai",1),
  ("midjourney","Midjourney","Midjourney","ai",1),("langchain","LangChain","LangChain","ai",1),
  ("altman-ouster","Removal_of_Sam_Altman_from_OpenAI","Sam Altman fired OpenAI board","ai",1),
  ("pause-letter","Pause_Giant_AI_Experiments:_An_Open_Letter","AI pause open letter","ai",1),
  ("grok","Grok_(chatbot)","Grok xAI","ai",1),("character-ai","Character.ai","Character.AI","ai",1),
  ("bun","Bun_(software)","Bun JavaScript runtime","dev",1),
  ("reddit-api","2023_Reddit_API_controversy","Reddit API protest blackout","social",1),
  ("lemmy","Lemmy_(social_network)","Lemmy","social",1),
  ("unity-fee","Unity_Technologies","Unity runtime fee","dev",1),
  ("lk-99","LK-99","LK-99 superconductor","science",1),
  ("titan-sub","Titan_submersible_implosion","OceanGate Titan submersible","science",0),
  ("chandrayaan-3","Chandrayaan-3","Chandrayaan-3","science",0),
  ("cybertruck","Tesla_Cybertruck","Tesla Cybertruck","consumer",1),
  ("barbie","Barbie_(film)","Barbie movie","film",0),("oppenheimer","Oppenheimer_(film)","Oppenheimer film","film",0),
  ("eras-tour","The_Eras_Tour","Taylor Swift Eras Tour","culture",0),
  ("rich-men-north","Rich_Men_North_of_Richmond","Rich Men North of Richmond","culture",0),
  ("try-small-town","Try_That_in_a_Small_Town","Try That in a Small Town","culture",0),
  ("ice-spice","Ice_Spice","Ice Spice","culture",0),("peso-pluma","Peso_Pluma","Peso Pluma","culture",0),
  ("rizz","Rizz","rizz","culture",0),("bed-rotting","Bed_rotting","bed rotting","culture",0),
  ("bud-light","2023_Bud_Light_boycott","Bud Light boycott","consumer",0),
  ("svb","Collapse_of_Silicon_Valley_Bank","Silicon Valley Bank collapse","finance",0),
  ("first-republic","First_Republic_Bank","First Republic Bank","finance",0),
  ("credit-suisse","Acquisition_of_Credit_Suisse_by_UBS","Credit Suisse UBS","finance",0),
  ("pepe-coin","Pepe_(cryptocurrency)","Pepe memecoin","crypto",1),
  ("friend-tech","Friend.tech","friend.tech","crypto",1),
  ("ordinals","Ordinals_(Bitcoin)","Bitcoin Ordinals inscriptions","crypto",1),
  ("xylazine","Xylazine","xylazine tranq","health",0),("lecanemab","Lecanemab","Leqembi lecanemab","health",0),
  ("ba-2-86","SARS-CoV-2_Variant_BA.2.86","BA.2.86 Pirola variant","health",0),
  ("berberine","Berberine","berberine nature's Ozempic","health",0),
  ("baldurs-gate-3","Baldur's_Gate_3","Baldur's Gate 3","games",0),
  ("totk","The_Legend_of_Zelda:_Tears_of_the_Kingdom","Tears of the Kingdom","games",0),
  ("hogwarts-legacy","Hogwarts_Legacy","Hogwarts Legacy","games",0),
  ("starfield","Starfield_(video_game)","Starfield","games",0),
  ("pizza-tower","Pizza_Tower","Pizza Tower","games",0),("dave-the-diver","Dave_the_Diver","Dave the Diver","games",0),
  ("redfall","Redfall","Redfall","games",0),("gollum-game","The_Lord_of_the_Rings:_Gollum","Gollum game","games",0),
  ("forspoken","Forspoken","Forspoken","games",0),("immortals-aveum","Immortals_of_Aveum","Immortals of Aveum","games",0),
  ("hi-fi-rush","Hi-Fi_Rush","Hi-Fi Rush","games",0),("sea-of-stars","Sea_of_Stars","Sea of Stars","games",0),
  ("cities-skylines-2","Cities:_Skylines_II","Cities Skylines II","games",0),("payday-3","Payday_3","Payday 3","games",0),
  ("armored-core-6","Armored_Core_VI:_Fires_of_Rubicon","Armored Core VI","games",0),
  ("lies-of-p","Lies_of_P","Lies of P","games",0),
  ("last-of-us-tv","The_Last_of_Us_(TV_series)","The Last of Us HBO","tv",0),("beef-tv","Beef_(TV_series)","Beef Netflix","tv",0),
  ("saltburn","Saltburn_(film)","Saltburn","film",0),("fnaf-film","Five_Nights_at_Freddy's_(film)","Five Nights at Freddy's movie","film",0),
  ("the-flash-film","The_Flash_(film)","The Flash movie","film",0),("the-marvels","The_Marvels","The Marvels","film",0),
  ("sound-of-freedom","Sound_of_Freedom_(film)","Sound of Freedom","film",0),("m3gan","M3GAN","M3GAN","film",0),
  ("cocaine-bear","Cocaine_Bear","Cocaine Bear","film",0),("talk-to-me","Talk_to_Me_(2023_film)","Talk to Me A24","film",0),
  ("damar-hamlin","Damar_Hamlin","Damar Hamlin","sports",0),("wembanyama","Victor_Wembanyama","Victor Wembanyama","sports",0),
  ("angel-reese","Angel_Reese","Angel Reese","sports",0),("rubiales","Luis_Rubiales","Luis Rubiales","sports",0),
 ],
 "time-2025": [
  ("deepseek","DeepSeek","DeepSeek","ai",1),("manus-agent","Manus_(AI_agent)","Manus AI agent","ai",1),
  ("mcp","Model_Context_Protocol","Model Context Protocol","ai",1),("vibe-coding","Vibe_coding","vibe coding","ai",1),
  ("gpt-5","GPT-5","GPT-5","ai",1),("veo","Veo_(text-to-video_model)","Google Veo 3","ai",1),
  ("windsurf","Windsurf_(company)","Windsurf Codeium","ai",1),("figure-ai","Figure_AI","Figure AI humanoid","ai",1),
  ("ai-2027","AI_2027","AI 2027 scenario","ai",1),
  ("italian-brainrot","Italian_brainrot","Italian brainrot","culture",0),("six-seven","6-7_(meme)","6-7 meme","culture",0),
  ("clanker","Clanker","clanker","culture",0),("kpop-demon-hunters","KPop_Demon_Hunters","KPop Demon Hunters","film",0),
  ("golden-huntrix","Golden_(Huntrix_song)","Golden Huntrix","culture",0),
  ("adolescence-tv","Adolescence_(TV_series)","Adolescence Netflix","tv",0),("the-pitt","The_Pitt","The Pitt","tv",0),
  ("minecraft-movie","A_Minecraft_Movie","Minecraft Movie chicken jockey","film",0),("sinners","Sinners_(2025_film)","Sinners Coogler","film",0),
  ("weapons-film","Weapons_(2025_film)","Weapons movie","film",0),("snow-white-2025","Snow_White_(2025_film)","Snow White remake","film",0),
  ("mickey-17","Mickey_17","Mickey 17","film",0),("elio","Elio_(film)","Elio Pixar","film",0),
  ("showgirl","The_Life_of_a_Showgirl","Life of a Showgirl","culture",0),("alex-warren","Alex_Warren","Alex Warren Ordinary","culture",0),
  ("dtmf","Debí_Tirar_Más_Fotos","Debi Tirar Mas Fotos","culture",0),("mayhem-gaga","Mayhem_(Lady_Gaga_album)","Lady Gaga Mayhem","culture",0),
  ("sombr","Sombr","sombr","culture",0),("addison-rae-album","Addison_(album)","Addison Rae album","culture",0),
  ("switch-2","Nintendo_Switch_2","Nintendo Switch 2","consumer",1),
  ("liberation-day","Liberation_Day_tariffs","Liberation Day tariffs","finance",0),
  ("doge","Department_of_Government_Efficiency","DOGE government efficiency","finance",0),
  ("trump-coin","$Trump","$TRUMP memecoin","crypto",1),("libra-scandal","$Libra_cryptocurrency_scandal","LIBRA Milei","crypto",1),
  ("hyperliquid","Hyperliquid","Hyperliquid","crypto",1),("circle-ipo","Circle_Internet_Group","Circle USDC IPO","finance",0),
  ("genius-act","GENIUS_Act","GENIUS Act stablecoin","crypto",0),("bybit-hack","2025_Bybit_hack","Bybit hack","crypto",1),
  ("bitcoin-reserve","Strategic_Bitcoin_Reserve","Strategic Bitcoin Reserve","crypto",0),
  ("coreweave","CoreWeave","CoreWeave","finance",1),("figma-ipo","Figma","Figma IPO","finance",1),
  ("measles-2025","2025_Southwest_United_States_measles_outbreak","Texas measles outbreak","health",0),
  ("maha","Make_America_Healthy_Again","Make America Healthy Again","health",0),
  ("2024-yr4","2024_YR4","asteroid 2024 YR4","science",0),("3i-atlas","3I/ATLAS","3I/ATLAS interstellar comet","science",0),
  ("majorana-1","Majorana_1","Microsoft Majorana 1","science",1),("colossal","Colossal_Biosciences","Colossal dire wolf","science",0),
  ("rubin-obs","Vera_C._Rubin_Observatory","Rubin Observatory first images","science",0),
  ("ns-31","Blue_Origin_NS-31","Blue Origin all-female flight Katy Perry","science",0),
  ("split-fiction","Split_Fiction","Split Fiction","games",0),("clair-obscur","Clair_Obscur:_Expedition_33","Clair Obscur Expedition 33","games",0),
  ("schedule-1","Schedule_I_(video_game)","Schedule I game","games",0),("repo-game","R.E.P.O.","R.E.P.O. game","games",0),
  ("peak-game","Peak_(video_game)","Peak game Aggro Crab","games",0),("kcd2","Kingdom_Come:_Deliverance_II","Kingdom Come Deliverance 2","games",0),
  ("mh-wilds","Monster_Hunter_Wilds","Monster Hunter Wilds","games",0),("ac-shadows","Assassin's_Creed_Shadows","Assassin's Creed Shadows","games",0),
  ("silksong","Hollow_Knight:_Silksong","Silksong","games",0),("mindseye","MindsEye","MindsEye game","games",0),
  ("arc-raiders","ARC_Raiders","Arc Raiders","games",0),("blue-prince","Blue_Prince","Blue Prince","games",0),
  ("grow-a-garden","Grow_a_Garden","Grow a Garden Roblox","games",0),("nightreign","Elden_Ring_Nightreign","Elden Ring Nightreign","games",0),
  ("dispatch-game","Dispatch_(video_game)","Dispatch game","games",0),("splitgate-2","Splitgate_2","Splitgate 2","games",0),
 ],
}
# second wave: more flops and uncovered domains
B["time-2023-more"] = [
  ("day-before","The_Day_Before","The Day Before game","games",0),("atomic-heart","Atomic_Heart","Atomic Heart","games",0),
  ("dead-island-2","Dead_Island_2","Dead Island 2","games",0),("exoprimal","Exoprimal","Exoprimal","games",0),
  ("wo-long","Wo_Long:_Fallen_Dynasty","Wo Long Fallen Dynasty","games",0),("jusant","Jusant","Jusant game","games",0),
  ("party-animals","Party_Animals_(video_game)","Party Animals game","games",0),("palia","Palia_(video_game)","Palia","games",0),
  ("artifact-app","Artifact_(app)","Artifact news app","software",1),("post-news","Post_News","Post News social","social",1),
  ("spoutible","Spoutible","Spoutible","social",1),("inflection-ai","Inflection_AI","Inflection AI Pi","ai",1),
  ("runway-ai","Runway_(company)","Runway Gen-2","ai",1),("zig-lang","Zig_(programming_language)","Zig language","dev",1),
  ("euclid","Euclid_(spacecraft)","Euclid telescope","science",0),("luna-25","Luna_25","Luna 25","science",0),
  ("starship-ift1","Starship_flight_test_1","Starship first flight test","science",1),("psyche","Psyche_(spacecraft)","Psyche mission","science",0),
  ("arbitrum","Arbitrum","Arbitrum","crypto",1),("sui","Sui_(blockchain)","Sui blockchain","crypto",1),
  ("lensa","Lensa_(app)","Lensa AI avatars","ai",1),("bereal","BeReal","BeReal","social",1),
]
B["time-2024-more"] = [
  ("pop-mart","Pop_Mart","Pop Mart blind box","consumer",0),("lunchly","Lunchly","Lunchly","consumer",0),
  ("owala","Owala","Owala water bottle","consumer",0),("celsius-drink","Celsius_Holdings","Celsius energy drink","consumer",0),
  ("liquid-death","Liquid_Death","Liquid Death","consumer",0),("feastables","Feastables","Feastables MrBeast","consumer",0),
  ("huberman","Andrew_Huberman","Andrew Huberman","health",0),("marburg-rwanda","2024_Marburg_virus_disease_outbreak_in_Rwanda","Marburg virus Rwanda","health",0),
  ("bitcoin-etf","Spot_bitcoin_exchange-traded_fund","spot bitcoin ETF","crypto",1),
  ("eigenlayer","EigenLayer","EigenLayer restaking","crypto",1),("ethena","Ethena","Ethena USDe","crypto",1),
  ("alaska-1282","Alaska_Airlines_Flight_1282","Alaska Airlines door plug","finance",0),
  ("tiktok-ban","Protecting_Americans_from_Foreign_Adversary_Controlled_Applications_Act","TikTok ban law","social",1),
  ("im-1","IM-1","Odysseus lunar lander","science",0),("slim","Smart_Lander_for_Investigating_Moon","SLIM moon lander","science",0),
  ("polaris-dawn","Polaris_Dawn","Polaris Dawn spacewalk","science",0),("starship-ift5","Starship_flight_test_5","Starship booster catch","science",1),
  ("europa-clipper","Europa_Clipper","Europa Clipper","science",0),("friend-wearable","Friend_(product)","Friend AI pendant","hardware",1),
  ("windows-recall","Windows_Recall","Windows Recall","software",1),("ai-overviews","AI_Overviews","Google AI Overviews","ai",1),
  ("astera-labs","Astera_Labs","Astera Labs","finance",1),
]
B["time-2025-more"] = [
  ("pope-leo","Pope_Leo_XIV","Pope Leo XIV","culture",0),("mamdani","Zohran_Mamdani","Zohran Mamdani","culture",0),
  ("steal-a-brainrot","Steal_a_Brainrot","Steal a Brainrot Roblox","games",0),("ghost-of-yotei","Ghost_of_Yōtei","Ghost of Yotei","games",0),
  ("mario-kart-world","Mario_Kart_World","Mario Kart World","games",0),("dk-bananza","Donkey_Kong_Bananza","Donkey Kong Bananza","games",0),
  ("dune-awakening","Dune:_Awakening","Dune Awakening","games",0),("killing-floor-3","Killing_Floor_3","Killing Floor 3","games",0),
  ("fbc-firebreak","FBC:_Firebreak","FBC Firebreak","games",0),("hades-2","Hades_II","Hades II","games",0),
  ("battlefield-6","Battlefield_6","Battlefield 6","games",0),("death-stranding-2","Death_Stranding_2:_On_the_Beach","Death Stranding 2","games",0),
  ("pi-network","Pi_Network","Pi Network mainnet","crypto",1),("iphone-air","IPhone_Air","iPhone Air","consumer",1),
  ("orforglipron","Orforglipron","orforglipron","health",0),("cagrisema","CagriSema","CagriSema","health",0),
  ("k2-18b","K2-18b","K2-18b biosignature","science",0),("moonshot-kimi","Moonshot_AI","Kimi K2 Moonshot","ai",1),
  ("qwen","Qwen","Qwen Alibaba","ai",1),("lovable","Lovable_(company)","Lovable AI app builder","ai",1),
  ("tesla-optimus","Optimus_(robot)","Tesla Optimus","hardware",1),
]
# third wave: niche, hyped-but-small topics (likely faded; labels still come only from pageviews)
B["time-2023-niche"] = [
  ("hive-social","Hive_Social","Hive Social","social",1),("cohost","Cohost","Cohost","social",1),("nostr","Nostr","Nostr","social",1),
  ("damus","Damus","Damus Nostr client","social",1),("gleam-lang","Gleam_(programming_language)","Gleam language","dev",1),
  ("opentofu","OpenTofu","OpenTofu","dev",1),("llama-cpp","Llama.cpp","llama.cpp","ai",1),("mamba-arch","Mamba_(deep_learning_architecture)","Mamba state space model","ai",1),
  ("stablelm","StableLM","StableLM","ai",1),("pika-labs","Pika_Labs","Pika Labs video","ai",1),("arm-ipo","Arm_Holdings","Arm IPO","finance",0),
  ("zuranolone","Zuranolone","zuranolone Zurzuvae","health",0),("nirsevimab","Nirsevimab","nirsevimab Beyfortus","health",0),
  ("wild-hearts","Wild_Hearts_(video_game)","Wild Hearts game","games",0),("crime-boss","Crime_Boss:_Rockay_City","Crime Boss Rockay City","games",0),
  ("settlers-new-allies","The_Settlers:_New_Allies","Settlers New Allies","games",0),("ravenswatch","Ravenswatch","Ravenswatch","games",0),
  ("witchfire","Witchfire","Witchfire","games",0),("jagged-alliance-3","Jagged_Alliance_3","Jagged Alliance 3","games",0),
  ("sons-of-the-forest","Sons_of_the_Forest","Sons of the Forest","games",0),("disney-speedstorm","Disney_Speedstorm","Disney Speedstorm","games",0),
]
B["time-2024-niche"] = [
  ("ghostty","Ghostty","Ghostty terminal","dev",1),("ladybird","Ladybird_(web_browser)","Ladybird browser","dev",1),
  ("valkey","Valkey","Valkey Redis fork","dev",1),("gemma","Gemma_(language_model)","Google Gemma","ai",1),
  ("luma-ai","Luma_AI","Luma Dream Machine","ai",1),("meta-orion","Orion_(glasses)","Meta Orion glasses","hardware",1),
  ("playdate","Playdate_(console)","Playdate console","hardware",1),("donanemab","Donanemab","donanemab Kisunla","health",0),
  ("nightingale-game","Nightingale_(video_game)","Nightingale game","games",0),("dustborn","Dustborn","Dustborn","games",0),
  ("kunitsu-gami","Kunitsu-Gami:_Path_of_the_Goddess","Kunitsu-Gami","games",0),("visions-of-mana","Visions_of_Mana","Visions of Mana","games",0),
  ("funko-fusion","Funko_Fusion","Funko Fusion","games",0),("unknown-9","Unknown_9:_Awakening","Unknown 9 Awakening","games",0),
  ("south-park-snow-day","South_Park:_Snow_Day!","South Park Snow Day","games",0),("banishers","Banishers:_Ghosts_of_New_Eden","Banishers Ghosts of New Eden","games",0),
  ("pacific-drive","Pacific_Drive","Pacific Drive","games",0),
]
B["time-2025-niche"] = [
  ("chatgpt-atlas","ChatGPT_Atlas","ChatGPT Atlas browser","ai",1),
  ("genspark","Genspark","Genspark","ai",1),("lost-soul-aside","Lost_Soul_Aside","Lost Soul Aside","games",0),
  ("mafia-old-country","Mafia:_The_Old_Country","Mafia The Old Country","games",0),("atomfall","Atomfall","Atomfall","games",0),
  ("south-of-midnight","South_of_Midnight","South of Midnight","games",0),("khazan","The_First_Berserker:_Khazan","First Berserker Khazan","games",0),
  ("avowed","Avowed","Avowed","games",0),("civ-7","Sid_Meier's_Civilization_VII","Civilization VII","games",0),
  ("tempest-rising","Tempest_Rising","Tempest Rising","games",0),("outer-worlds-2","The_Outer_Worlds_2","Outer Worlds 2","games",0),
  ("borderlands-4","Borderlands_4","Borderlands 4","games",0),("doom-dark-ages","Doom:_The_Dark_Ages","Doom The Dark Ages","games",0),
  ("ninja-gaiden-4","Ninja_Gaiden_4","Ninja Gaiden 4","games",0),("lost-records","Lost_Records:_Bloom_&_Rage","Lost Records Bloom and Rage","games",0),
  ("dying-light-beast","Dying_Light:_The_Beast","Dying Light The Beast","games",0),("berachain","Berachain","Berachain","crypto",1),
]

def existing_ids():
    ids = set(re.findall(r'\{ id: "([^"]+)"', open("scripts/build-trend-sources.ts").read()))
    for f in glob.glob("data/benchmarks/trend-sources/**/trends.json", recursive=True):
        j = json.load(open(f)); ids |= {t["id"] for t in (j["trends"] if isinstance(j, dict) else j)}
    return ids

def resolve(titles):
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i+50]
        q = urllib.parse.urlencode({"action":"query","format":"json","redirects":1,"titles":"|".join(t.replace("_"," ") for t in chunk)})
        j = json.load(urllib.request.urlopen(urllib.request.Request("https://en.wikipedia.org/w/api.php?"+q, headers={"User-Agent":UA})))
        q_ = j["query"]; m = {}
        for n in q_.get("normalized", []): m[n["from"]] = n["to"]
        r = {x["from"]: x["to"] for x in q_.get("redirects", [])}
        missing = {p["title"] for p in q_["pages"].values() if "missing" in p}
        for t in chunk:
            n = m.get(t.replace("_"," "), t.replace("_"," ")); n = r.get(n, n)
            out[t] = None if n in missing else n.replace(" ","_")
        time.sleep(0.5)
    return out

taken = existing_ids()
import os
for batch, rows in B.items():
    if os.path.exists(f"data/benchmarks/trend-sources/candidates/{batch}.json"):
        continue  # a written candidates file is fixed (lanes may be reading it)
    seen = set(); res = resolve([r[1] for r in rows]); outl = []
    for (i, art, label, dom, tech) in rows:
        assert i not in seen, i; seen.add(i)
        if i in taken: print(f"  {batch}: skip {i} (id taken)"); continue
        a = res[art]
        if not a: print(f"  {batch}: MISSING {art}"); continue
        if a != art: print(f"  {batch}: {art} -> {a}")
        d = {"id": i, "label": label, "article": a, "domain": dom}
        if tech: d["tech"] = True
        outl.append(d)
    json.dump(outl, open(f"data/benchmarks/trend-sources/candidates/{batch}.json","w"), indent=1)
    print(batch, len(outl))
