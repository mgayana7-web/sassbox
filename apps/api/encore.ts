import type { QuizGenre } from "@sassbox/shared";

// A second curated set. Each row lists the intended option before its distractors.
export const encore: Record<QuizGenre, [string, string, string, string, string][]> = {
  animation: [
    ["At 24 fps on twos, how many new drawings are needed for a 5-second shot that holds a single pose for its last second?", "49","48","60","97"],
    ["A walk cycle uses twelve poses on twos. At 24 fps, how many cycles fit into a minute screened at half speed?", "30","15","60","120"],
    ["A shot is rendered at twice the width and height with three times the samples per pixel. How does the sample count change?", "Twelvefold","Sixfold","Eightfold","Ninefold"],
    ["A camera advances 8 cm. A layer 2 m away shifts by 12 pixels. How far does a parallel layer 6 m away shift?", "4 pixels","6 pixels","24 pixels","36 pixels"],
    ["A character moves 100 pixels in a second with constant acceleration from rest. How far has it moved halfway through?", "25 pixels","50 pixels","75 pixels","12.5 pixels"],
  ],
  bollywood: [
    ["Which film pairs a Shakespearean tragedy set in Kashmir with the final instalment of Vishal Bhardwaj’s adaptation trilogy?", "Haider","Omkara","Maqbool","Kaminey"],
    ["A Hindi classic inspired by a Sarat Chandra novel was directed by both Bimal Roy and Sanjay Leela Bhansali. Which one?", "Devdas","Parineeta","Biraj Bahu","Bandini"],
    ["Which Hindi film features a radio broadcaster and was the first collaboration between Mani Ratnam and Shah Rukh Khan?", "Dil Se","Swades","Guru","Raavan"],
    ["Which cricket drama shared the foreign-language Oscar race with Amélie and the winner No Man’s Land?", "Lagaan","Iqbal","Patiala House","Jersey"],
    ["Which director made both a revenge thriller set partly in Pune and a 2018 black comedy about a pianist?", "Sriram Raghavan","Vishal Bhardwaj","Anurag Kashyap","Dibakar Banerjee"],
  ],
  hollywood: [
    ["Which Best Picture winner was Hitchcock’s first American film and features a mansion called Manderley?", "Rebecca","Vertigo","Notorious","Suspicion"],
    ["Which director won consecutive directing Oscars for a backstage comedy and a survival drama?", "Alejandro González Iñárritu","Alfonso Cuarón","Ang Lee","Clint Eastwood"],
    ["A 24 fps production records a chase at 72 fps. How much screen time does a four-second stunt occupy without interpolation?", "12 seconds","8 seconds","16 seconds","6 seconds"],
    ["Which composer scored both a shark thriller set on Amity Island and the first film featuring archaeologist Indiana Jones?", "John Williams","Jerry Goldsmith","Elmer Bernstein","John Barry"],
    ["A DP changes from f/2 to f/4 at fixed shutter speed. Which ISO restores exposure if the starting value was 400?", "1600","800","100","3200"],
  ],
  general_current_affairs: [
    ["Finland joined NATO in April 2023. How many months later did the next Nordic member join, counting calendar months?", "11 months","9 months","13 months","15 months"],
    ["Which G20 presidency immediately followed the one that admitted the African Union and immediately preceded South Africa’s?", "Brazil","Indonesia","India","Italy"],
    ["Which COP host country followed the UAE and preceded Brazil in the annual UN climate summit sequence?", "Azerbaijan","Egypt","Georgia","Kazakhstan"],
    ["Which 2023 lunar mission’s rover was deployed between the failure of Luna 25 and the landing of Japan’s SLIM?", "Chandrayaan-3","Chang’e 4","Chandrayaan-2","Chang’e 6"],
    ["Which alliance expanded twice in 2023–24, first admitting the country east of Sweden and then Sweden itself?", "NATO","ASEAN","AUKUS","BRICS"],
  ],
  sitcoms: [
    ["Which Seinfeld alias links the fictional latex industry to George’s architectural ambitions?", "Art Vandelay","H.E. Pennypacker","Kel Varnsen","Bob Sacamano"],
    ["Which Friends character officiates Monica and Chandler’s wedding and later marries Phoebe to Mike?", "Joey","Ross","Gunther","Richard"],
    ["Which workplace sitcom features a merger with Stamford and a warehouse foreman who later joins Athlead?", "The Office","Superstore","Parks and Recreation","Brooklyn Nine-Nine"],
    ["Which Community character has a film obsession and hosts a pretend morning programme with Troy?", "Abed","Jeff","Pierce","Dean Pelton"],
    ["Which sitcom starts with a radio psychiatrist returning to his hometown and features a brother who shares his profession?", "Frasier","Cheers","Becker","Wings"],
  ],
  slangs: [
    ["A creator gives a suspiciously enthusiastic review while concealing payment. Which term describes the promoter rather than the audience?", "Shill","Lurker","Stan","Troll"],
    ["A brand stages an apparently spontaneous fan campaign with paid accounts. Which tactic simulates grassroots support?", "Astroturfing","Newsjacking","Crowdfunding","Subtweeting"],
    ["A reply earns 900 likes to an original post’s 90. Which slang term describes the reversal of approval?", "Ratioed","Shadowbanned","Doxxed","Ghosted"],
    ["A poster addresses friends, employers and strangers at once, accidentally merging separate social audiences. What happened?", "Context collapse","Filter bubble","Groupthink","Moral panic"],
    ["A headline deliberately provokes anger to generate comments rather than merely hiding the ending. What tactic is this?", "Rage bait","Soft launch","Lore dump","Vagueposting"],
  ],
  geography: [
    ["A flight leaves at 23:30 UTC+5:30 and lasts 8 hours. What local time does it reach a UTC−4 destination?", "22:00","02:00","21:30","23:00"],
    ["On a 1:250,000 map, two towns are 8 cm apart. A road is 25% longer than the straight line. How long is it?", "25 km","20 km","30 km","16 km"],
    ["An eastbound ship crosses the date line at 01:00 Tuesday. Ignoring local offsets, what is its adjusted day?", "Monday","Wednesday","Sunday","Thursday"],
    ["A river drops 180 metres along 12 kilometres. What is its average percentage gradient?", "1.5%","15%","0.15%","6.7%"],
    ["Two meridians are about 222 km apart at the equator. At latitude 60° north, what is their approximate separation?", "111 km","157 km","192 km","444 km"],
  ],
  maths: [
    ["Three fair coins are tossed. Given at least one head, what is the probability of exactly two heads?", "3/7","3/8","1/2","2/7"],
    ["What is the smallest positive integer divisible by both 18 and 24 that is also a perfect square?", "144","72","216","288"],
    ["If a + b = 9 and ab = 14, what is the value of a³ + b³?", "351","365","477","603"],
    ["A bag holds four red and three blue balls. Draw twice without replacement. What is the probability of different colours?", "4/7","3/7","2/7","12/49"],
    ["How many diagonals does a regular polygon have if each exterior angle is 30 degrees?", "54","66","44","48"],
  ],
  science: [
    ["A pendulum’s length quadruples while gravity falls to one quarter. By what factor does its small-angle period change?", "Fourfold","Twofold","Eightfold","Unchanged"],
    ["Two identical resistors are rewired from series to parallel at constant voltage. What happens to total power?", "Quadruples","Doubles","Halves","Stays constant"],
    ["A planet has double Earth’s radius and eight times its mass. What is its surface gravity relative to Earth’s?", "Twice","Four times","Half","Equal"],
    ["An ideal gas at 300 K is compressed to half its volume while pressure triples. What is the final temperature?", "450 K","600 K","900 K","150 K"],
    ["A sound intensity level rises by 20 decibels. What is the ratio of final to initial intensity?", "100:1","10:1","20:1","40:1"],
  ],
  animals: [
    ["Which egg-laying mammal detects prey with electrical receptors while its eyes and nostrils are closed underwater?", "Platypus","Echidna","Desman","Otter"],
    ["Which cephalopod has an external chambered shell and adjusts buoyancy through a siphuncle?", "Nautilus","Cuttlefish","Vampire squid","Argonaut"],
    ["Which animal’s feeding apparatus combines a radula with a rock-scraping tongue in a single conical shell?", "Limpet","Barnacle","Mussel","Chiton"],
    ["Which marine fish has a male brood pouch and uses an upright swimming posture?", "Seahorse","Clownfish","Goby","Cardinalfish"],
    ["A bat receives a returning echo in 30 milliseconds. At 340 m/s, how far away is the insect?", "5.1 m","10.2 m","2.55 m","17 m"],
  ],
};
