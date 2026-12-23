import { print, type StoryId } from './stories'

type Passage = {
  heading?: string
  figure?: string
  relatedStory?: StoryId
  furtherReading?: { id: string; label: string }
  photo?: number
  paragraphs: [string, ...string[]]
  references: [string, ...string[]]
}

// Each passage has a numbered note. Disputed claims travel together under their conflict ID.
export const essays: Record<StoryId, Passage[]> = {
  S008: [
    {
      paragraphs: [
        'In room D44, ten-year-old George Davis was asleep. Next door in D42, his father was trying to persuade a woman to stay.',
        'It was October 1926, somewhere on the North Atlantic. Wind and rain swept the decks of the Majestic. In the sitting room, David Paul Davis had found a peculiar place to sit. He’d settled into the opening of a porthole and put his feet up on the sofa.',
        'Back in Tampa, people would spend years trying to account for the next few seconds.',
      ],
      references: ['clm-8217', 'clm-8221', 'clm-8213', 'clm-8223', 'cfl-8212'],
    },
    {
      heading: 'A man who could sell water',
      photo: print('ast-2212'),
      relatedStory: 'S010',
      paragraphs: [
        'That’s Davis on the right, watching Helen Wainwright sign a contract to promote Davis Islands. For a man who made his living selling real estate, he’d done unusually well with a piece of Tampa Bay.',
        'Two years before the crossing, people had lined up to buy lots in his new neighborhood. In about three hours, the first section sold out. Some customers made a profit selling to the people behind them in line. A fish could still have swum across every lot.',
        'Then came the part of the deal that took a little longer. James Covington puts the second payments Davis expected in 1926 at $4 million and the money received below $30,000. A National Register history calls those figures Davis’s share of profits. The distinction is unresolved.',
        'After the Majestic sailed, some people back in Florida would try to solve the mystery of the porthole by doing that subtraction.',
      ],
      references: ['clm-8214', 'cfl-2201', 'clm-2235', 'clm-2237', 'cfl-8271', 'cfl-9903'],
    },
    {
      heading: 'Out of New York',
      figure: 'ast-8220',
      paragraphs: [
        'The Majestic sailed from New York for Europe.',
        'Davis was traveling first class on the White Star liner. He had brought George and his lawyer, Le Roy Delaney. For a lawyer hoping to get a few uninterrupted hours with a busy client, an Atlantic crossing had its advantages.',
        'They were not the only people in his party. TampaPix, drawing on a Milwaukee Sentinel photograph and the later passenger lists, also places Lucille Zehring’s mother, Alice Smith, aboard, with private detective Raymond C. Schindler and Gay Young.',
        'One theory of the trip is that Davis meant to divorce Elizabeth Nelson, who was reported to be in Paris; that Schindler came to look into her doings there; and that Delaney came to handle the divorce. Kite-Powell, as TampaPix reprints him from In Search of David Paul Davis, doubts that reading. A large party, including people from Davis Properties, is a strange arrangement for a quiet divorce. The purpose of the voyage is still a theory.',
        'Just before midnight on Tuesday, Delaney would later tell the Associated Press, he and Davis broke off a discussion about business. They agreed to pick it up at ten the next morning.',
      ],
      references: ['clm-8229', 'clm-8213', 'clm-8211', 'clm-8290', 'cfl-8215'],
    },
    {
      figure: 'ast-8221',
      heading: 'The sitting room',
      paragraphs: [
        'The woman with Davis that night was Lucille Zehring. That’s how her name appeared in the Sarasota Herald. Maritime historian Mark Chirnside calls her Lucile Gehring. His reconstruction takes us through the hours between dinner and the alarm.',
        'In his telling, the two shared champagne. Davis also drank rye. Three times she tried to leave. Three times he pulled her back. In the passage outside, night watchman R. W. Tyrell knew the pair by sight. They often stayed up late together. He didn’t intervene.',
        'Davis pointed to the porthole and told her he’d go through it if she left. She took it for bluster. He put money on the table and told her to keep it.',
        'Then he took his seat in the porthole.',
        'She remembered him calling out, “catch me honey, I’m slipping.” She had hold of his arm for a moment. Then she didn’t.',
      ],
      references: ['clm-8230', 'clm-8217', 'cfl-8212'],
      furtherReading: { id: 'src-8211', label: 'See the sofa and portholes on a later deck plan' },
    },
    {
      heading: 'Two lights in the water',
      paragraphs: [
        'Tyrell heard her scream. At about five in the morning, word reached the bridge. The Majestic turned. The crew threw out two lighted lifebuoys, readied the emergency boats and posted lookouts.',
        'For about an hour the ship circled in rough water. No one found Davis.',
        'In Tampa, his business associate Arthur Y. Milam received a wireless message. The Daily Times printed it in an extra. It began “Dave lost overboard early this morning.” It ended “No hope. Advise family.”',
        'For a little while, according to historian James Covington, work on Davis Islands stopped.',
      ],
      references: ['clm-8221', 'clm-8224', 'clm-8225'],
      furtherReading: {
        id: 'src-8212',
        label: 'See the Tampa Daily Times extra on printed page 106',
      },
    },
    {
      figure: 'ast-8215',
      heading: 'How many people were in D42?',
      paragraphs: [
        'Look at the two women on the left. The Milwaukee Sentinel identified them as Zehring and her mother, Alice Smith. Months later, the paper would run this picture alongside an artist’s idea of what going over the side of the Majestic might look like.',
        'It’s the woman second from the left who complicates the story.',
        'Delaney told the Associated Press that both women had been in the room and both had seen Davis fall. In his version, Davis was showing off his balance on a window ledge. Chirnside’s account follows Zehring and Davis, with no mention of her mother in the room. The picture puts the women together aboard ship. It can’t put either of them in D42 at five in the morning.',
        'Even the calendar has caused trouble. Tampa historian Rodney Kite-Powell gives October 12. Chirnside gives October 13. Delaney’s account in the clipping below puts the fall on Wednesday morning, the 13th. October 13 is also the day the Tampa papers reported the news. The date on a newspaper can tell us when Tampa knew. It can’t settle the date at sea.',
      ],
      references: ['clm-8231', 'cfl-8212', 'cfl-8211', 'clm-8211'],
      furtherReading: { id: 'src-8215', label: 'Open the illustrated Milwaukee Sentinel feature' },
    },
    {
      figure: 'ast-8214',
      heading: 'What the insurance money settled',
      paragraphs: [
        'Zehring believed Davis had slipped. His brother Milton, who went to New York to speak to her afterward, also believed it was an accident. Milton acknowledged that Davis drank. He also said he thought David probably meant to divorce his second wife and marry his girlfriend. That last part is Milton’s claim, not a finding.',
        'In the fuller version TampaPix reprints from Kite-Powell, Lucille had described a party. Davis was sitting in an open porthole, one of the big ones. It was storming. He was blown out the window. She started to scream and grabbed his leg, and the leg was blown out of her hands. Chirnside’s reconstruction has her catching an arm, and no party. Delaney put her mother in the room. The accounts do not agree on who was there, or on what she caught.',
        'The captain suspected suicide, according to Kite-Powell. That warning at the porthole and the money left on the table read differently if you take the threat seriously. Delaney, for his part, remembered a man who had every intention of keeping a ten o’clock appointment.',
        'There was talk of a push. The accounts we found offer no witness who saw one. And because no one ever recovered a body, another possibility had a long life in Florida. Could Davis have arranged to disappear?',
        'For Sumter Lowry, that was a $300,000 question. His company, Victory National Life, had insured Davis for that amount. Lowry sent an investigator to England.',
        'The detail that mattered in Lowry’s telling was the door. A steward had seen Davis go in. He’d stayed outside until someone raised the alarm. He hadn’t seen Davis come out. When he went in to look for him, Davis was gone.',
        'The investigator concluded Davis was dead. Lowry paid the claim. That answered the question of whether Davis had walked out. It left the question of the porthole wide open.',
      ],
      references: ['cfl-8212', 'cfl-9903', 'clm-8211', 'clm-8223', 'clm-8292'],
    },
    {
      heading: 'Other people who thought they knew',
      paragraphs: [
        'The captain was not the only person who suspected suicide. Jerome McLeod had joined D. P. Davis Properties in 1925 as assistant publicity director, after a stint at the Tampa Daily Times. In a later interview, as TampaPix presents Kite-Powell’s In Search of David Paul Davis, McLeod said Davis got drunk, and when he got drunk he got maudlin. McLeod thought Davis had killed himself.',
        'A steward’s story went further. In that account, a steward outside the room overheard an argument. Davis said, “I can go on living or end it. I can make money or spend it. It all depends on you.” Then came a loud splash.',
        'That is hard to square with the steward Lowry’s investigator described. In Lowry’s telling, the man at the door heard voices, stayed put, and had to be told that Davis had gone overboard. One steward hears a splash. The other waits for the alarm. Both stories cannot be a complete record of the same door.',
      ],
      references: ['clm-8293', 'cfl-8213', 'cfl-9903'],
    },
    {
      heading: 'The questions the stories leave',
      paragraphs: [
        'Kite-Powell, as TampaPix presents him, does not try to pick a winner. Some accounts leave Davis and Zehring alone. Others put a party in the room. The Majestic was among the largest liners afloat, and Davis was a small man, but could he really sit in one of those portholes and be blown overboard? Could a steward outside a closed door hear a splash that happened outside the ship, dozens of yards below an open window?',
        'Murder, too, stayed in circulation. Some stories said Davis had as much as $50,000 in cash with him. Others said he hardly ever carried large amounts of money. Kite-Powell writes that motive and opportunity do not seem to favor murder, and also that a man who had lost so much money so quickly would have made enemies. No witness in these accounts saw a killing. Until new evidence turns up, the cash, the push and the rest remain stories.',
      ],
      references: ['clm-8296', 'cfl-8214', 'clm-8299', 'cfl-9903'],
    },
    {
      heading: 'What followed her home',
      paragraphs: [
        'In July 1927, TampaPix reports, Lucille made public letters Davis had written her in the summer of 1926. The letters themselves are not in our files. The report is that she published them, and that they added to a story that was already hard to close.',
        'The papers called her a Mack Sennett bathing beauty. TampaPix notes that lists of those bathing beauties do not include her, and that the press still accepted the billing. In August 1927 she married Duke Fabio Carafa D’Andria in New York. That is as far as this story needs to follow her.',
      ],
      references: ['clm-8302', 'cfl-8216', 'clm-8305'],
      furtherReading: {
        id: 'src-8217',
        label: 'Read TampaPix on the death stories and Lucille Zehring',
      },
    },
    {
      heading: 'Line 24',
      figure: 'ast-8216',
      paragraphs: [
        'Of all the people on the Majestic, the one who had slept a few feet away could tell the least about what happened. TampaPix recounts George’s memory of being woken and told the captain couldn’t find his father. After the ship docked in France, he remembered being taken sightseeing in Paris. The October 16 Sarasota Herald places him in Paris, too.',
        'On October 23, a different liner, the Berengaria, left Cherbourg for New York. She arrived on the 29th. A little piece of the passenger list survives in the collection at TampaPix.',
        'George did not travel home alone. On line 23 is Elizabeth Davis, 23, married, born in Ocala, of Tampa. The Sarasota Herald identified her as George’s stepmother and said Davis had married her the year before. That makes her D. P. Davis’s wife, and the Tampa historian Rodney Kite-Powell records his marriage to Elizabeth Nelson Davis on October 10, 1925. On line 25 is Le Roy Delaney, 45, Davis’s attorney, the lawyer who had expected to see Davis at ten.',
        'Between them, on line 24, is George R. Davis, whose surname the clerk spelled “Davies”. Age ten, born in Jacksonville. Home address, Tampa, Florida.',
      ],
      references: ['clm-8227', 'clm-8226', 'clm-8211'],
      furtherReading: {
        id: 'src-8217',
        label: 'Explore the passenger records and newspaper clippings at TampaPix',
      },
    },
  ],
  S012: [
    {
      paragraphs: [
        'In September 1926, M. A. Glott of Chicago had two lots to sell on Davis Islands. Lots 5 and 6, Block 66. Glott was prepared to lose $3,000 on the deal.',
        'That was only the opening offer. According to historian James Covington’s account of the ad in the Tampa Tribune, the buyer could name the terms.',
        'There’s a little suspense left in that classified ad. Did anybody answer? We haven’t found a sale. But a few streets’ worth of island history survives in the paperwork for three houses, and it gives us a pretty good idea of what it meant to own real estate in Tampa when the line of people waiting to buy it disappeared.',
      ],
      references: ['clm-2266', 'clm-8273', 'clm-8274', 'clm-0108'],
    },
    {
      heading: 'Twenty cents down',
      photo: print('ast-0030'),
      paragraphs: [
        'Look at the southern end of the islands in this February 1926 photograph. You can see the outline of a neighborhood. You can also see water where a good deal of the neighborhood ought to be.',
        'The financing worked a little like the dredging. You could get the outline down on paper and fill in the middle later.',
        'Take a $5,000 lot. Under the arrangement described in a later federal court case, you could put down $1,000 in cash and sign notes for the other $4,000. Now suppose somebody offered you $6,000 for it the next morning. Before costs, you’d have doubled the cash you put in.',
        'There was a reason to think somebody might. At the first sale, buyers had turned around and sold to people still in line. Then came the morning when your next payment was due and the only person interested in your lot was the fellow who held your note.',
      ],
      references: ['clm-0107', 'clm-2254', 'clm-2235', 'clm-2268'],
      relatedStory: 'S006',
    },
    {
      heading: 'A penny on the dollar would have been an improvement',
      paragraphs: [
        'Covington says Davis expected $4 million in second payments in 1926 and took in less than $30,000. At a penny on the dollar he’d have collected $40,000.',
        'There’s a catch in those famous numbers. The National Register history of Davis Islands gives the same two amounts but calls the money Davis’s share of the profits. A dollar a customer owes the company and a dollar the owner gets to keep are two very different dollars. Without the books, we can’t settle which calculation survived.',
        'What the court record does give us is a summer full of people who’d stopped paying or were trying to get out of paying. And on Columbia Drive, we can put a name to one man who eventually gave up his house.',
      ],
      references: ['cfl-8271', 'clm-2268', 'clm-8273'],
    },
    {
      heading: 'The broker who lost his tower',
      paragraphs: [
        'Herbert C. Draper sold real estate for a living. In 1926 the Tampa Investment Company built him a $20,000 house at 36 Columbia Drive. It had a name fit for a little castle. La Torreta.',
        'The history filed with the National Register says the bust ruined Draper. By the end of the decade he’d handed the title back to Davis Islands, Inc. In 1930 the company sold the house to Robert Washington.',
        'We don’t know what Washington paid. We do know why you’d have trouble finding the next two houses by looking for two front doors.',
      ],
      references: ['clm-8273', 'clm-8275'],
      furtherReading: { id: 'src-8271', label: 'Read the history of La Torreta on PDF page 8' },
    },
    {
      heading: 'One buyer, two houses',
      paragraphs: [
        'In September 1925, architect Franklin O. Adams and the Wishart Construction Company got permits for a pair of houses at 129 and 131 West Davis Boulevard. The permits valued each at $8,000.',
        'The boom ended. Both houses were still available. Another two years went by.',
        'Then, in November 1928, along came Thomas J. Hanlon. He had a professional interest in the neighborhood. He was a senior man at Stone & Webster, the firm that had taken over management of the unsold property.',
        'Hanlon bought both houses. Then he hired Adams, the same architect named on the permits, to turn them into one.',
        'By May 1929, Frost Construction had finished the job. In 1931 Hanlon sold the combined house to Dr. Revel Ely.',
      ],
      references: ['clm-8274', 'clm-8275'],
      furtherReading: {
        id: 'src-8272',
        label: 'See the two addresses in the property history on PDF page 7',
      },
    },
    {
      heading: 'The house missing from the count',
      paragraphs: [
        'In April 1927, the Milwaukee Sentinel gave its readers a wonderfully tidy version of the boom. The checks poured in, Boston bankers took charge and the story hurried on to the mystery of Davis’s death. Turn back to the aerial photograph at the top of this page, taken two months after that article appeared. The dredging was still going on.',
        'The company that finished the improvements spent about $9 million on the job, according to the federal court account. Sales contracts covered roughly a third.',
        'But for a measure of the bust you can carry around the neighborhood, try the address on the National Register form. It says 131 West Davis Boulevard. The remarkable thing about that house is how much of 129 came with it.',
      ],
      references: ['clm-8276', 'clm-0108', 'clm-2267', 'clm-8275'],
      furtherReading: {
        id: 'src-8215',
        label: 'Read the original Milwaukee Sentinel feature, page 9',
      },
    },
  ],
  S011: [
    {
      paragraphs: [
        'Suppose you’re house hunting in Tampa in August 1954. You’ve got a street map, a pencil and one firm requirement. You’d like a house across from a park.',
        'At the south end of Davis Islands, you might have done considerably better. You could have bought a piece of the park.',
        'There was just one catch. As historian Rodney Kite-Powell tells it, the Spanish War Memorial Park had made it onto Tampa street maps well into the 1940s. On the ground, the park and its museum had never materialized.',
      ],
      references: ['clm-2272', 'clm-2273'],
      furtherReading: {
        id: 'src-0004',
        label: 'Find the park in Kite-Powell’s history of the islands',
      },
    },
    {
      heading: 'The most important word was “when”',
      paragraphs: [
        'The park had made it quite a bit farther than the city limits. On August 20, 1935, it got an act of Congress.',
        'Read the first word of the law. “When.” The secretary of the interior would pick out suitable land. Tampa would give it to the United States for free. When the federal government had title, the land would become a memorial park.',
        'You could put the name on a street map a good deal faster than you could get all that done. Kite-Powell says the land stayed with Tampa. Nineteen summers later, the city had a different idea for it.',
      ],
      references: ['clm-2271', 'clm-2272', 'clm-2273'],
      furtherReading: { id: 'src-2210', label: 'Read the one-sentence law' },
    },
    {
      heading: 'This time you could bid',
      paragraphs: [
        'The first people who bought lots on Davis Islands in 1924 had to be quick. D. P. Davis set the prices in advance. If somebody ahead of you picked the lot you wanted, offering Davis another hundred dollars wasn’t going to move you up the line. So far, this 1954 sale is the only documented auction of Davis Islands land.',
        'Thirty years later, the seller was City Hall. And this time, an extra hundred might actually do you some good.',
        'On August 10 and 11, 1954, Tampa offered 73 lots at auction. In Kite-Powell’s account, builders and real estate agents took some, but most buyers were people looking for a place to build a home. Every lot that sold met or beat its appraisal.',
      ],
      references: ['clm-2201', 'clm-2273'],
      relatedStory: 'S006',
    },
    {
      heading: 'What would $3,097 buy?',
      paragraphs: [
        'Possibly nothing. That’s the problem with averages.',
        'Kite-Powell reports that 56 lots sold for a combined $173,440. Divide the money by the lots that changed hands and you get $3,097.14 apiece. We don’t know of a single buyer who wrote a check for that amount.',
        'And here’s where the arithmetic gets interesting. If the city offered 73 and sold 56, how many lots did it still have?',
        'Seventeen is a perfectly good answer to a slightly different question. That’s how many went unsold in the auction. Tampa had another 55 waiting for a later sale. Count both groups and the city still had 72 lots, just one shy of putting on the whole show again.',
      ],
      references: ['clm-2273', 'clm-2274'],
      furtherReading: { id: 'src-0040', label: 'Check the figures in Davis Islands in the 1950s' },
    },
    {
      heading: 'Was your house one of the 56?',
      paragraphs: [
        'This is where we’d like to hand you a map and a pencil again.',
        'We can check the arithmetic. The original August 10–12 Tampa Morning Tribune coverage cited by Kite-Powell and a list of winning bids are still missing from our files. The totals remain unconfirmed beyond his account.',
        'Even a map showing all 73 lots would leave us with a puzzle. Which 17 should we leave blank? To put a dot on your house, we’d need a sale record giving the lot and block, then a map from the time to put those numbers on the ground.',
        'Until then, there’s a particularly good reason to be careful about what we draw on a map of Davis Islands. Remember the park.',
      ],
      references: ['clm-2272', 'clm-2273'],
    },
  ],
  S009: [
    {
      paragraphs: [
        'The last big night at the Davis Islands Coliseum caught the neighbors in their yards with the garden hoses out.',
        'It was January 26, 1967. Close to a thousand people came to the corner of Chesapeake and Danube, by historian Rodney Kite-Powell’s count. The Tampa Tribune even reported on how well the new bridge had handled the traffic.',
        'From St. Petersburg, all the way across the bay, you could see why they’d come.',
      ],
      references: ['clm-8252', 'clm-8253', 'clm-8251', 'clm-8241'],
    },
    {
      heading: 'Three orchestras and a very good floor',
      figure: 'ast-8242',
      paragraphs: [
        'The Coliseum opened on December 15, 1925. Chip Weiner describes fireworks and three orchestras. Imagine trying to find a good excuse to sit out the next dance.',
        'The Burgert Brothers got inside three months later and took what may be the best picture of the place. Every light seems to be on. You can pick out the painted trees on the stage. Along the walls, two long rows of chairs sit just far enough apart to give a shy person a terrible walk across the floor to ask somebody to dance.',
        'The Gasparilla krewe held its Coronation Ball here. On other occasions the management let people bring cars into the ballroom. A motor show and a grand ball both required a good deal of elbow room.',
        'When the time came to find a steadier use for the hall, the most valuable thing in the picture was right under the photographer’s feet.',
      ],
      references: ['clm-8242', 'clm-8245', 'clm-8246', 'clm-8247'],
    },
    {
      heading: 'Eight wheels apiece',
      paragraphs: [
        'Give each dancer a pair of roller skates and you can keep the music, the polished wood and all those seats for people who’d prefer to watch.',
        'The rink lasted more than twenty years. A beginner could come in for a weekend lesson. A considerably more confident skater could come for roller derby.',
        'Bowling came next. According to Weiner, the plans called for 36 lanes, a nursery and a playground. Somebody had even thought about the problem of leaving a small child in one part of a building that big while you bowled in another. The proposed solution was closed-circuit television. You could check up on the kids between frames.',
        'Whether the cameras ever went in is a harder question. Even the year of the changeover depends on whom you ask. Weiner puts renovations in 1959. Kite-Powell puts the switch after a sale in 1963.',
      ],
      references: ['clm-8248', 'cfl-8241', 'clm-8254'],
      furtherReading: { id: 'src-8245', label: 'Look down the row of seats at Coliseum Lanes' },
    },
    {
      heading: 'A second supermarket?',
      figure: 'ast-8243',
      paragraphs: [
        'Look past the supermarket, all the way to the left. That sliver of a building is the bowling alley, according to the archivists at USF.',
        'When former owner Harry Warner got the Coliseum back, he wanted to turn it into the very thing in the foreground. The city wouldn’t change the zoning.',
        'Warner tried again. Would Tampa like to buy the place for $100,000 and run it as a recreation center? After all, that was more or less what Tampa had been using it for all along.',
        'The city passed. For a year and a half, the big room stood empty.',
      ],
      references: ['clm-8243', 'clm-8251'],
    },
    {
      heading: 'The last crowd on Chesapeake',
      paragraphs: [
        'Kite-Powell puts the start of the fire at about 9:30 that Thursday night. For more than an hour, nobody noticed. Firefighters went to work at 10:40. According to Kite-Powell, Tampa fire marshal Joe Gomez later blamed vandals.',
        'Twenty-three fire trucks came. More than a hundred firefighters worked past midnight. The trouble for the neighbors was what kept coming down out of the sky. Burning embers were landing all over the neighborhood.',
        'That’s where the garden hoses came in. By the next night, what was left of the Coliseum was still smoldering. Every other building had made it through.',
      ],
      references: ['clm-8252', 'clm-8253'],
      furtherReading: { id: 'src-0194', label: 'Read Rodney Kite-Powell’s account of the fire' },
    },
    {
      heading: 'One more look at the windows',
      figure: 'ast-8244',
      paragraphs: [
        'So did the Coliseum burn down, or did somebody tear it down?',
        'George “Skip” Gandy IV caught the answer in a fraction of a second. Where the roof once met the wall, all you can see is a row of stubs. Follow the thin line up from the right and there, hanging out over the street, is one of the towers from the first photograph.',
        'It still has its little roof.',
      ],
      references: ['clm-8244', 'clm-8252', 'clm-8241'],
    },
  ],
  S010: [
    {
      paragraphs: [
        'The woman in the middle of the picture, the one with the flowers, would become the first woman to swim the English Channel.',
        'According to the International Swimming Hall of Fame, the first choice for the job was the woman in the white hat.',
        'Her name was Helen Wainwright. If you’d been a high school girl in Tampa that winter and you wanted to get a little faster in the water, there was a chance you could have had her for a coach.',
      ],
      references: ['clm-8261', 'clm-8267', 'clm-8268', 'clm-8265'],
    },
    {
      heading: 'Two silvers, a long way apart',
      figure: 'ast-8262',
      paragraphs: [
        'The woman on the left in the group photograph is Aileen Riggin. She and Helen were fourteen when they went to the Olympics in Antwerp in 1920. At the American trials, Helen beat Aileen on the springboard. At the Olympics, Aileen beat Helen.',
        'So Helen came home with a silver medal. Four years later, in Paris, she won another one. There was a small difference in what she had to do to earn it.',
        'In Antwerp, hitting the water was the end of the performance. In Paris, it was the start. She had 400 meters of freestyle to go.',
        'She was picked for a longer swim. France to England. A pulled muscle took her out of the running. Her teammate Gertrude Ederle tried that summer but didn’t make it.',
      ],
      references: ['clm-8262', 'clm-8266', 'clm-8267'],
      furtherReading: { id: 'src-8265', label: 'See Wainwright’s two Olympic results' },
    },
    {
      heading: 'A real estate man with a job for a swimmer',
      photo: print('ast-2212'),
      relatedStory: 'S008',
      paragraphs: [
        'Here’s Helen again, with a pen in her hand. The man watching her sign is D. P. Davis.',
        'Davis had a gift for getting people to spend an afternoon looking at the real estate he had for sale. Put on a boat race and everybody on Bayshore had a reason to look across the water at his islands. Hire a stunt pilot and you could get them to look up, too.',
        'For Helen he had a particularly neat piece of work. How do you show people how big your new neighborhood is? Hire an Olympic swimmer to go all the way around it.',
        'The Burgert Brothers made a copy of this photograph in October 1925. Six months later the results of the swim turned up on the sports page of a newspaper in Manchester, Connecticut.',
      ],
      references: ['clm-8214', 'clm-8263', 'clm-8264'],
    },
    {
      heading: 'Four hours and fifty minutes',
      paragraphs: [
        'The Manchester Evening Herald put the distance at ten miles and the time at four hours and fifty minutes. Both figures remain unconfirmed. It rained steadily. The wind was up. Even the tide was working against her.',
        'Try putting that swim into the hours of an ordinary Saturday. Say you saw Helen off at eight. You could go home, cook breakfast, wash up, do the shopping, come back for lunch and still have time to find a good spot to watch her finish at ten to one.',
        'The paper’s verdict on her condition at the finish was “apparently untired.”',
        'To see what Helen got out of the arrangement, turn back to the top of the story. The subject that day, April 26, 1926, was the field of swimmers preparing to try the English Channel. Helen was back on the list.',
      ],
      references: ['clm-8264', 'clm-8267'],
    },
    {
      heading: 'The names on the bill',
      paragraphs: [
        'On August 6, 1926, it was Gertrude Ederle who walked out of the water in England.',
        'The three women in the photograph got back together. Helen, Gertrude and Aileen went on tour. They played theaters across America. For the convenience of the audience, they brought the water with them in a portable tank.',
        'The part of Helen’s winter in Tampa that’s easiest to miss takes up just a few lines at the bottom of that sports story. According to the Herald, she’d spent the season teaching on Davis Islands. She’d chaired the water sports committee for the Tampa Bay regatta. And she’d helped local high school girls get ready for their races. Those details remain unconfirmed outside the newspaper account.',
        'Imagine being sixteen, coming up for air at the end of a hard swim and trying to explain to Helen Wainwright that you were tired.',
      ],
      references: ['clm-8268', 'clm-8269', 'clm-8265', 'clm-8263'],
      furtherReading: {
        id: 'src-8264',
        label: 'Read the Swimming Hall of Fame’s account of the three teammates',
      },
    },
  ],
  S002: [
    {
      paragraphs: [
        'There’s a swimmer at Roy Jenkins Pool who never gets out. She’s up on the second floor, just where the elevator arrives, swimming across a wall of ceramic tile.',
        'You can tell a good part of the pool’s history by asking how she got up there. Start with the elevator. It came along in 2014. The upstairs pool deck? That goes all the way back to 1929.',
      ],
      references: ['clm-8206', 'clm-8205', 'clm-8201'],
    },
    {
      heading: 'Room for 400 bathing suits',
      paragraphs: [
        'The Davis Islands pool cost $75,000 to build. For a sense of what the people behind it had in mind, take a look at the dressing rooms.',
        'Historian Rodney Kite-Powell describes a plan with space for 400 people to change. Only 200 of them were headed for this pool. The other 200 would have gone south to a second pool, sunk into the ground. You could have made a day of trying the high one and the low one. Much of that grand plan stayed on paper.',
        'One idea that did make it through, according to Kite-Powell, was a rather clever way to keep street shoes off the deck. Along with the showers came a basin of circulating water. A pleasure for bare feet. A powerful argument against wearing your good shoes.',
      ],
      references: ['clm-8201', 'clm-8202', 'clm-8203'],
    },
    {
      heading: 'The man beside the water',
      paragraphs: [
        'So where does Roy Jenkins come in? For more than three decades, the place was simply the Davis Islands pool.',
        'Jenkins spent eleven years as an official at the Tampa Invitational Swim Meet. Think of a race from his side of the pool. A swimmer gets a few lengths in the spotlight. An official stays for heat after heat. In 1965, Tampa put his name on the building.',
      ],
      references: ['clm-8201', 'clm-8204'],
    },
    {
      heading: 'Nine months out of the water',
      paragraphs: [
        'In 2023 the city counted 28,880 visits here. The following September, Hurricane Helene flooded the building. A pool can be a whole story off the ground and still depend on a building full of equipment that has to stay dry.',
        'The pumps went. So did the filters and the elevator. By the time Tampa announced in July 2025 that swimmers were back, the repairs had cost more than $600,000. Nine months had gone by.',
        'Next time you go, start counting swimmers before you even get wet. Ray Nager put his in stainless steel on the two gates downstairs. Upstairs, Celso Gonzalez and Roberto Biaggi gave theirs a sunrise and a whole wall to herself. They called her Swimming with the Wind.',
      ],
      references: ['clm-8207', 'clm-1246', 'clm-8208', 'clm-8206'],
    },
  ],
  S006: [
    {
      paragraphs: [
        'Penn Dawson went into the Davis Islands sales office on October 4, 1924, and bought two lots. By the time he walked out, he owned neither. A man from Atlanta had paid him a $1,000 premium for the pair.',
        'Dawson had company. Other buyers were selling to people still waiting their turn in line. Out in the bay, the dredging hadn’t even begun. Every one of those lots was underwater.',
      ],
      references: ['cfl-2207', 'clm-2235', 'clm-2237'],
    },
    {
      heading: 'What a good spot in line was worth',
      paragraphs: [
        'It’s tempting to picture an auctioneer. But D. P. Davis had already set the prices. Buyers could study a map and the terms ahead of time. When the doors opened, the rule was first come, first served, with a limit of two lots apiece.',
        'Pearl Culbreath Brewer later recalled the wonderfully short question facing a buyer at the door. Which number did you want?',
        'That explains the brisk little business at the back of the line. Davis could set the price of a lot exactly once. After that, the person who got there first could name a new one.',
      ],
      references: ['clm-2201', 'clm-2228', 'clm-2235'],
    },
    {
      heading: 'The money due later',
      paragraphs: [
        'In about three hours the Hyde Park section was gone. Most accounts put the count at 300 lots. Historian Thomas Meyer gives 306. Either way, the word to watch is “sold.”',
        'A later court case spells out the arrangement. Buyers put down 20 percent in cash and signed notes for the rest. For every dollar of land sold, eighty cents still had to come through the door.',
        'By summer, many buyers had stopped paying. The company that finished the improvements spent about $9 million doing it. Sales contracts covered roughly a third.',
        'Look back at the bright sign on Franklin Street. The photograph dates to January 1925, a few months after the rush. Penn Dawson managed to get his money before he left the building. The man whose name was up in lights never had it that easy.',
      ],
      references: [
        'cfl-2201',
        'cfl-2207',
        'clm-2254',
        'cfl-8271',
        'clm-2268',
        'clm-2267',
        'clm-2211',
      ],
    },
  ],
  S003: [
    {
      paragraphs: [
        'Here’s a small trap for anyone labeling family photographs. You find a picture of a shop on East Davis Boulevard. You can make out the words Davis Island Super Market. You think, “Oh, Pete’s.” Out comes the pen.',
        'Hold off for a minute. The Burgert Brothers photograph above is dated February 28, 1952. That sign is on the Bay Isle Building, at 238 East Davis Boulevard.',
      ],
      references: ['clm-0101'],
    },
    {
      heading: 'Follow the numbers',
      paragraphs: [
        'Pete’s is the name attached to another address, 304 East Davis. Chip Weiner’s history puts its opening in 1955. That date still needs a second source, but it leaves us with a lovely puzzle. A supermarket with almost the same name already had a sign up three years earlier, down the street.',
        'Did the business move? Did two grocers simply go for the most obvious name in the neighborhood? The sign alone can’t tell us. A receipt with the proprietor’s name and the street number could do more here than a beautiful photograph of the entire block.',
      ],
      references: ['clm-0131', 'clm-0101'],
    },
    {
      heading: 'Look above the shops',
      photo: print('ast-0037'),
      paragraphs: [
        'To find the corner again in the twenties, forget the lettering. Follow the roofline. In this January 1926 picture, scaffolding gets in the way. The outlines of the towers are what give the place away.',
        'That’s our reading of the photograph. It matters because accounts of Bay Isle disagree even about who drew the plans. One credits M. Leo Elliott and dates the finished building to 1925. The National Register credits Martin L. Hampton and puts it ready for tenants in April 1926.',
      ],
      references: ['cfl-0012'],
    },
    {
      photo: print('ast-0038'),
      paragraphs: [
        'Here’s the June view. The arcade is clear. If we’ve matched those towers correctly, the scaffolding came down sometime between the two pictures. That makes the spring date plausible. It still leaves the architect a mystery.',
        'One last number for the grocery list. In February 2023, Duckweed Urban Grocery opened at 302 East Davis. That puts 302 right beside Pete’s old number, 304. If someone gives you directions by the old grocery store, ask which decade they mean.',
      ],
      references: ['cfl-0012', 'clm-0137', 'clm-0131'],
    },
  ],
  S007: [
    {
      paragraphs: [
        'When the evacuation order came for Davis Islands in September 2017, some parents packed up their children and took them to work. Their workplace was Tampa General Hospital, right in the evacuation zone.',
        'To understand how a hospital in the path of a hurricane became the place to bring the kids, start with a very different trip off the island.',
      ],
      references: ['clm-1228', 'clm-1233', 'clm-8209'],
    },
    {
      heading: 'The ride inland',
      paragraphs: [
        'As Hurricane Elena threatened Tampa Bay in 1985, patients left the 611-bed hospital on Davis Islands by ambulance, police car and city bus. Picture the work hidden in that last word. Someone had to decide who could travel together, who needed an ambulance and who would be waiting at the other end.',
        'Thirty-two years later, with Irma approaching, the hospital faced the same question for each person in its care. Which would put this patient in greater danger, the storm or the ride out? About 800 patients stayed, along with hundreds of staff and family members.',
      ],
      references: ['clm-1228', 'clm-1233'],
    },
    {
      heading: 'Who looks after the children?',
      paragraphs: [
        'Hospital spokesperson Ellen Fiss told The Weather Channel that at least 100 patients were on ventilators. The hospital judged that moving such fragile patients would put them in greater danger.',
        'Keeping a patient in a familiar bed also meant keeping someone at the bedside. Fiss described another problem that followed staff to work. Some had nowhere else to take their children. So the children came to the hospital, too.',
      ],
      references: ['clm-8209', 'clm-1233'],
    },
    {
      heading: 'Thirty-three feet up',
      paragraphs: [
        'By the time Helene arrived in September 2024, Tampa General had found a way to put some distance between the hospital and the bay without leaving the island. Its new central energy plant, finished two years earlier, sat 33 feet above sea level.',
        'Around the campus, crews put up a temporary flood barrier. The hospital reported that it kept the water out and care continued. In October, for Milton, crews put the barrier up again.',
        'It’s easy to see the achievement in a photograph of water piled up against a wall. The harder part to picture is what happened on the dry side. A patient who needed help breathing could stay in the same bed.',
      ],
      references: ['clm-1262', 'clm-1261', 'clm-1246'],
    },
  ],
  S005: [
    {
      paragraphs: [
        'On August 17, 1925, a photographer caught the Mirasol Hotel in the act of going up. You might reasonably expect the next picture in this story to show the finished hotel. Instead, take a look at this piece of empty ground.',
      ],
      references: ['cfl-0011'],
    },
    {
      photo: print('ast-0036'),
      heading: 'Two hotels, one very good excuse for getting lost',
      paragraphs: [
        'The inscription on this negative places us at Biscayne Avenue and Blanca Street. It says work on the Davis Arms Hotel began here in 1925. By the time the photographer came by in July 1928, there was an open lot.',
        'Even the day of the photograph has two versions. The inscription says July 7. The library catalog says July 10. For once, three days make very little difference. The question is where the hotel went.',
        'One National Register account says the Davis Arms was built as the Mirasol. Historian Rodney Kite-Powell says the Davis Arms was never built. Look at the two sites separately and there’s room for a distinction between starting a hotel and finishing one.',
      ],
      references: ['cfl-0011'],
    },
    {
      photo: print('ast-0045'),
      heading: 'Try 86 Davis Boulevard',
      paragraphs: [
        'Here’s the Mirasol in 1934. The photographic trail puts it at 86 Davis Boulevard as early as April 1926. By the time someone photographed the empty lot at Biscayne and Blanca, guests could already have spent two winters at the Mirasol.',
        'There’s one last wrong turn available. A 1939 photograph of a highway patrol car puts the Mirasol at number 115 in its caption. That’s an address where earlier photographs place yet another hotel, the Palmerin.',
        'Perhaps the name traveled from one project to the other. We haven’t found the paperwork that would settle that. What the photographers gave us is a place for each story, one with a hotel you could check into and one where the best evidence is the empty space.',
      ],
      references: ['clm-0104', 'clm-0103', 'cfl-0011'],
    },
  ],
  S001: [
    {
      paragraphs: [
        'Start at the bottom of the photograph and work your way up. Trace the thin edge of the island with a finger. Now try to find a dry route across the middle.',
        'As we read this aerial view from February 13, 1926, the north end has filled in. At the south end you can already see the outline of the place. Inside it is a considerable amount of bay.',
      ],
      references: ['clm-0107'],
    },
    {
      heading: 'What was here before the dredges?',
      paragraphs: [
        'An 1879 chart gives you a different sort of tour. The little marks on Depot Key show marsh, stippled here and there with sand. Just offshore, the surveyors wrote down what you’d hit if you dropped a weight over the side. M. for mud. S. for sand. And the rather satisfying hrd. S. for hard sand.',
        'Even the names take a little translating. The Florida Supreme Court in 1924 called the larger island Depot Key and the smaller one Grassy Island. If you grew up hearing Big Grassy and Little Grassy, you’ve got company in the photograph captions and the history books.',
      ],
      references: ['clm-0017', 'clm-0023', 'cfl-0001'],
    },
    {
      heading: 'The view a year later',
      photo: print('ast-0019'),
      paragraphs: [
        'On June 12, 1927, dredging was still going on at the south end. A map drawn by G. F. Young that same year already had a remarkably familiar outline.',
        'When we fit a preview of that plan to today’s shoreline, much of the edge comes within about 25 meters. That’s a rough comparison. The tempting mistake is to take the familiar shape as proof the land was finished.',
        'Go back to the first picture and try the walk again. There’s the trick of building an island. You can draw its edge twice, once on paper and once out in the bay, and still need a boat to cross it.',
      ],
      references: ['clm-0108', 'clm-0109', 'clm-0107'],
    },
  ],
  S004: [
    {
      paragraphs: [
        'On Friday afternoon, July 20, 2012, an Air Force cargo jet carrying 23 passengers and 19 crew came to a stop at the south end of Davis Islands. Forty-two people had just arrived in Tampa. They were about four miles from the airport.',
        'Their airport, that is.',
        'The C-17 Globemaster was supposed to land at MacDill Air Force Base. Instead, it had landed at Peter O. Knight. The little airport closed while the Air Force and local officials worked out how to get the plane off the island.',
        'Anyone with a long memory for Tampa aviation might have appreciated the predicament. The city’s airlines had moved out in 1946 for fear of running out of runway.',
      ],
      references: ['clm-8286', 'clm-8285', 'clm-8281'],
      furtherReading: {
        id: 'src-8286',
        label: 'Read WUSF’s report while the plane was still there',
      },
    },
    {
      figure: 'ast-8282',
      heading: 'Where the runway used to be a shortcut',
      paragraphs: [
        'For a sense of the room available, take a look at the picture the Burgert Brothers made on October 8, 1936. Pick a runway. Run your finger along it. Now try to make it longer.',
        'That water had already given up quite a bit of ground. The 1924 plan for Davis Islands had three islands. In the 1930s, crews filling land for the airport plugged the southeast entrance to Currituck Channel and joined two of them. Before a pilot could take a shortcut to downtown Tampa, somebody in a boat had lost one.',
        'There’s a small argument in the history books about when planes could start coming in. TampaPix gives 1935, James Covington says 1936 and Rodney Kite-Powell puts the airport in operation early in 1937. The photograph settles one question. By October 1936 you could find the runways from the air.',
      ],
      references: ['clm-8282', 'clm-0049', 'cfl-0014'],
    },
    {
      figure: 'ast-8283',
      heading: 'A table by the water',
      paragraphs: [
        'Here’s the terminal in July 1938. If you guessed waterfront restaurant, you’d get partial credit. Local historian Chip Weiner says the building had one. It also had a dance floor.',
        'The airport took its name from Tampa lawyer Peter Oliphant Knight. It even had a place for seaplanes. And for a while, if you booked a flight out of Tampa on Eastern or National, this was where you came to catch it.',
        'Look again at the picture at the top of the story. It’s December 1940. A twin-engine airplane has pulled up so close to the building that the people arriving by car appear to have the longer walk.',
      ],
      references: ['clm-8283', 'clm-8284', 'clm-8281', 'clm-8285'],
      furtherReading: {
        id: 'src-8284',
        label: 'See the terminal mural and more photographs at Old Tampa Photos',
      },
    },
    {
      heading: 'The yacht club that almost got an airport',
      paragraphs: [
        'As the airliners grew, the island had very little to offer them in the way of extra pavement. In 1946 Eastern and National packed up for Drew Field, the site of today’s Tampa International Airport.',
        'That left a choice piece of waterfront real estate with a restaurant and a dance floor in its past. In 1952, according to Weiner, a group of residents proposed an entirely sensible tenant. The Davis Islands Yacht Club.',
        'The answer was no. The old building came down in 1965. The airport stayed.',
      ],
      references: ['clm-8285', 'clm-8288', 'clm-8284'],
    },
    {
      heading: 'Four miles to go',
      paragraphs: [
        'Back to that Friday afternoon. The two airfields had one thing in common that was hard to appreciate from the ground. A runway at Peter O. Knight pointed in much the same direction as the one at MacDill. The resemblance ended well before the far end of the pavement.',
        'How do you get a very big airplane off a very small island? In this case, by making the airplane lighter. David Cenciotti reported in The Aviationist that the jet burned fuel for hours.',
        'Just before sunset, the C-17 took off. After all that time on the ground, its destination was still only four miles away.',
      ],
      references: ['clm-8286', 'clm-8287'],
      furtherReading: { id: 'src-8287', label: 'Watch the C-17 leave Davis Islands' },
    },
    {
      heading: 'The last lights to come back on',
      paragraphs: [
        'There’s another way to lose a runway on Davis Islands. On September 26, 2024, Hurricane Helene put the entire airfield under three to four feet of salt water, according to the airport authority. The flood reached more than 350 light fixtures and 45 taxiway signs. In October, Milton added wind damage.',
        'The runway lights came back the week of Thanksgiving. That left a surprisingly important part of the trip in the dark. Once you’ve landed, you still have to find your way to the hangar.',
        'On Friday, December 6, the taxiway lights were back, too. For the first time in more than two months, a pilot could arrive at Peter O. Knight after sunset.',
        'On purpose.',
      ],
      references: ['clm-1256', 'clm-1257', 'clm-1285', 'clm-8210', 'clm-1258'],
      furtherReading: {
        id: 'src-1226',
        label: 'Read the airport authority’s reopening announcement',
      },
    },
  ],
  S013: [
    {
      paragraphs: [
        'On a Thursday morning in May, a fighter from MacDill came down on the south side of Davis Islands. The street was Geneva Place. The house that took the worst of it was 695.',
        'People who lived nearby later remembered smoke and a noise they could not place. A school bus on South Davis Boulevard was close enough for the children aboard to see the smoke and still not know where it came from.',
        'The airplane was a McDonnell Douglas F-4C Phantom II, a two-seat jet built for speed. It had left MacDill on a training flight. Trouble developed on board.',
      ],
      references: ['clm-11035', 'clm-11038'],
      furtherReading: {
        id: 'src-11033',
        label: 'Read the Old Tampa Photos account of the crash',
      },
    },
    {
      heading: 'The crew left the airplane late',
      paragraphs: [
        'Both pilots stayed with the jet as long as they could. Then they ejected. They came down at the tip of Hookers Point, across the water from the island.',
        'What happened to them next depends on which account you read. Early newspaper reports said both men had only slight back injuries. Years later, the co-pilot’s daughter wrote that her father had broken his neck, broken his back on landing, and kept permanent nerve damage in his right shoulder.',
        'Those two accounts do not match. Both are kept here.',
      ],
      references: ['clm-11036', 'cfl-1101'],
    },
    {
      heading: 'Five houses, and nobody home',
      paragraphs: [
        'The wreckage damaged five homes on Geneva Place, near Jamaica Avenue. The greatest impact was at 695 Geneva Place. No resident was home. No resident was injured. All five houses were repaired.',
        'U.S. Air Force Brigadier General Frank J. Collins met Tampa Police Department officials at the scene.',
        'Skip Gandy photographed the wreckage that day. The University of South Florida holds those pictures in the Gandy Collection. The house at 695 Geneva Place stood for decades after the crash. It came down in early 2025, after Hurricane Helene’s storm surge flooded the island.',
      ],
      references: ['clm-11038', 'clm-11040', 'clm-11041', 'clm-11039'],
      furtherReading: {
        id: 'src-11034',
        label: 'See Gandy’s photograph of the wreckage at 695 Geneva Place',
      },
    },
  ],
  S014: [
    {
      paragraphs: [
        'When D. P. Davis opened a sales office in downtown Tampa, Davis Islands were still a dredging job in the bay. People lined up anyway. The first lots sold while a fish could still have swum across them.',
        'Lots on paper were only half the work. If the sand was going to hold its price, buyers had to see a neighborhood on it: tile roofs, stucco walls, and people already living there. Davis set out to put those houses up quickly, in one Mediterranean Revival look.',
      ],
      references: ['clm-9401', 'clm-9403', 'clm-9405'],
      relatedStory: 'S006',
    },
    {
      heading: 'Architects, and a style before a town',
      paragraphs: [
        'In November 1924 Davis hired the Miami architect Martin L. Hampton, who had worked with Addison Mizner in Palm Beach and George Merrick in Coral Gables, to design the first Mediterranean Revival buildings. Hampton’s office prepared designs for 20 Davis Islands structures. Seventeen of those were still standing when they were counted in 1989.',
        'From December, Tampa architect Franklin O. Adams, Jr. represented Hampton locally. Adams personally designed 29 structures from 1925 to 1935 that survived to that same count. In all, Davis employed 19 architects.',
        'Most houses of 1925 to 1932 were hollow clay tile under smooth or textured stucco, on poured concrete or brick, with barrel clay-tile roofs. The style was the sales argument you could walk past.',
      ],
      references: ['clm-9401', 'clm-9402', 'clm-9405'],
      furtherReading: {
        id: 'src-0011',
        label: 'Read the National Register survey of the Mediterranean Revival buildings',
      },
    },
    {
      heading: 'Officers on the island',
      paragraphs: [
        'Davis Properties promoted early houses along Adalia and Aegean avenues as model homes. Company officers were expected to live in the new development, as a visible endorsement.',
        'Lauriston G. Moore, an officer of D. P. Davis Properties, lived in Martin L. Hampton’s $15,000 house at 36 Aegean Avenue from 1925. Vice president Arthur Y. Milam commissioned Franklin O. Adams, Jr. for a $40,000 house at 301 Caspian Street. Both houses were still standing in December 2026.',
      ],
      references: ['clm-9403', 'clm-9413', 'clm-9414', 'clm-9415', 'clm-9416'],
      furtherReading: {
        id: 'src-9402',
        label: 'Read the National Register form for 36 Aegean Avenue',
      },
    },
    {
      heading: 'Davis’s own two addresses',
      paragraphs: [
        'By August 1925 Davis and his two sons were living at 32 Aegean Avenue. The National Register form records him there until May 1926. The architect of that first house is not documented; Hampton is only a possibility.',
        'That same August, Davis took a permit for his own $40,000 villa at 116 West Davis Boulevard, designed by Franklin O. Adams, Jr. He lived there from May to August 1926. After the boom broke, Howard G. Philbrook, president of Davis Islands, Inc., occupied the house. Augustus Van Eepoel, Jr. bought it in 1930.',
      ],
      references: ['clm-9409', 'clm-9411'],
      relatedStory: 'S008',
      furtherReading: {
        id: 'src-9401',
        label: 'Read the National Register form for 116 West Davis Boulevard',
      },
    },
    {
      heading: 'Two cheap houses, one buyer',
      paragraphs: [
        'The boom did not last. In August 1926 Stone & Webster’s associates took control and formed Davis Islands, Inc. Unsold speculative houses sat on the company’s books.',
        'At 98 and 100 West Davis Boulevard, Adams and Ballinger Engineering had permitted two $8,000 houses in 1925. In 1927 Davis Islands, Inc. hired Adams to combine them into one residence. The National Register form says the Tampa Tribune voted the revised house “House of the Year” in 1935. The combined house was still standing in December 2026.',
        'At 129 and 131 West Davis Boulevard, Adams and Wishart Construction had permitted another pair of $8,000 houses. Stone & Webster held them unsold until 1928, when executive Thomas J. Hanlon bought both. Adams and Frost Construction combined them by 1929. That house still stands, altered.',
      ],
      references: ['clm-0077', 'clm-9406', 'clm-9417', 'clm-9418', 'clm-9419', 'clm-9420'],
      relatedStory: 'S012',
      furtherReading: {
        id: 'src-9404',
        label: 'Read the National Register form for 100 West Davis Boulevard',
      },
    },
    {
      heading: 'A listing is not a lock',
      paragraphs: [
        'In 1985 and 1986 a preservation survey counted 129 surviving properties from 1926 to 1932. The National Register multiple-property form for the Mediterranean Revival buildings was certified in June 1989.',
        'National Register listing does not, by itself, stop an owner from demolishing a house. Davis Islands has no local historic district. The City of Tampa’s 2024 designations book lists three local landmarks on the islands: Roy Jenkins Pool, the Palace of Florence, and the Palmerin Hotel. It lists no single-family house.',
        'By December 2026 the county parcel records showed 86 parcels with a year built from 1920 to 1931, including 37 standing single-family houses from 1924 to 1926.',
      ],
      references: ['clm-9407', 'clm-9408', 'clm-13003'],
      furtherReading: {
        id: 'src-9424',
        label: 'Open the City of Tampa historic designations book',
      },
    },
    {
      heading: 'Both of Davis’s houses, gone',
      paragraphs: [
        'After Hurricane Helene, 32 Aegean Avenue was permitted for full demolition on November 21, 2024. County and city records in 2026 show a vacant residential lot.',
        'At 116 West Davis Boulevard, the Historic Preservation Commission voted 4-0 on July 15, 2025 to allow demolition on economic hardship after the 2024 storm damage. The full demolition permit issued on August 15, 2025. The 2026 parcel record shows a vacant lot there too.',
        'The two houses Davis himself lived in on the islands are gone. The model homes at 36 Aegean and 301 Caspian, and the combined house at 100 West Davis, were still standing when those records were checked.',
      ],
      references: ['clm-9410', 'clm-9412', 'clm-9414', 'clm-9416', 'clm-9418'],
      relatedStory: 'S015',
    },
  ],
  S015: [
    {
      paragraphs: [
        'Davis Islands sits in Hillsborough Bay, a short bridge from downtown Tampa. Most of the island is fill, a few feet above the water. When a hurricane pushes the Gulf into the bay, that fill is what the water meets.',
        'Hurricane Helene did that in September 2024. Two weeks later Hurricane Milton took a different track, and the bay behaved in the opposite way. This is the island-wide story. Tampa General Hospital’s own hurricane story is told separately.',
      ],
      references: ['clm-1246', 'clm-1252'],
      relatedStory: 'S007',
    },
    {
      heading: 'A storm that stayed offshore',
      paragraphs: [
        'Helene’s center passed about 107 nautical miles west of the island. That distance is an estimate from the official Atlantic hurricane track, not a surveyed line on the seawall. South winds on the storm’s east side drove Gulf water into Tampa Bay.',
        'The flooding on Davis Islands was storm surge: wind-driven water piled above the predicted tide. Gauge residuals reached about 7.3 to 7.8 feet above the predicted tide at the two Hillsborough Bay gauges.',
        'Hillsborough County ordered a mandatory evacuation of Zone A, which includes Davis Islands, from 9 a.m. on September 25. Residents were to be in a safe place by 5 a.m. the next morning.',
      ],
      references: ['clm-1221', 'clm-1246', 'clm-1263'],
    },
    {
      heading: 'What the gauges actually measured',
      paragraphs: [
        'The East Bay tide gauge, about 3.4 kilometres from the island, peaked at 7.20 feet above mean higher high water. That is 8.05 feet NAVD88, at 12:42 a.m. Eastern time on September 27. Old Port Tampa peaked at 6.83 feet above mean higher high water, or 7.62 feet NAVD88.',
        'Those are gauge readings. They are not high-water marks surveyed on Davis Islands streets. The City of Tampa’s 2025 vulnerability assessment says Davis Islands flooded when waters rose to elevation 8 feet NAVD88 according to that nearby East Bay gauge, and that the event overtopped seawalls. The city’s 8 feet and the gauge’s 7.20 feet use different datums. They should not be treated as the same measurement.',
        'As of December 22, 2026, the U.S. Geological Survey short-term network had no Helene high-water marks in Hillsborough County or on Davis Islands.',
      ],
      references: ['clm-1242', 'clm-1243', 'clm-13106', 'clm-13107', 'clm-13012'],
    },
    {
      heading: 'How much of the island the model covered',
      paragraphs: [
        'The island was built up. Interior grades run between 5 and 7 feet NAVD88. Roadways run 4 to 7 feet. Seawalls at Peter O. Knight Airport and along Channel Drive sit lower than 5 feet. Helene overtopped Davis Islands seawalls.',
        'A bathtub model, using the East Bay peak of 8.05 feet NAVD88 over 2025 lidar, put 831.5 of 858.3 land acres under water: about 97 percent. The modeled median depth was 1.94 feet. That 97 percent and that depth are estimates. They are not a house-by-house survey.',
        'Other figures describe different things. A television report spoke of five to eight feet of storm surge on the island. The National Hurricane Center gave 5 to 7 feet above ground as the maximum inundation within Tampa Bay. Surge is water above the predicted tide. Depth is water above the ground. The notes keep those accounts together.',
      ],
      references: ['clm-1252', 'clm-1253', 'cfl-1201'],
    },
    {
      heading: 'Rescue, fire, and the airport',
      paragraphs: [
        'Davis Islands stayed closed on Friday, September 27. Officials said 47 people and eight dogs were rescued on the island during the storm.',
        'Two Davis Islands homes caught fire that morning. One off Blanca Avenue burned while first responders could not reach it through the water. No injuries were reported. The cause was under investigation.',
        'At Peter O. Knight Airport, up to 4 feet of salt water covered the field. The airport authority put it at three to four feet. The whole airfield was covered. More than 350 light fixtures and 45 taxiway signs were affected. Night operations resumed in early December, after lighting repairs.',
      ],
      references: ['clm-1259', 'clm-1260', 'clm-1256', 'clm-1257', 'clm-1258'],
      relatedStory: 'S004',
    },
    {
      heading: 'The flood insurance count',
      paragraphs: [
        'For Helene, the National Flood Insurance Program recorded 936 claims in census tract 54.01, the tract used here for Davis Islands. Of those, 889 had a payment. Total paid was $130,663,446: building $108,416,388, contents $22,137,482, and increased cost of compliance $109,577.',
        'That is the flood-insurance tally for the tract. It is not a full bill for the island. Private flood and wind policies, uninsured contents, cars, hospital costs, airport repairs, and city streets are not in that number.',
      ],
      references: ['clm-1266'],
    },
    {
      heading: 'Permits, not a body count of houses',
      paragraphs: [
        'From September 26, 2024 to December 16, 2026, 185 Davis Islands parcels received full-demolition permits: 188 permits in all. Of those, 178 used explicit whole-structure wording and 7 were probable. Twenty-two parcels had permits citing storm, flood, or surge damage.',
        'A permit is not a completed demolition. Of the 185 parcels, 122 showed no building on the county layer of December 15, 2026, and 100 had a new-construction permit issued after the demolition permit. That last pair of counts is an interpretation of the permit and parcel records.',
        'In 2015 to 2023, an average of 27.1 parcels a year received full-demolition permits. Over 2.22 years that rate would have produced about 60 such parcels. The excess, about 125, is an estimate. The citywide count of 65 homes completely destroyed is a damage-inspection category for Helene and Milton together. Use “demolished after the storm” for the island permit count, not “destroyed by the storm.”',
      ],
      references: ['cfl-1204', 'clm-1275', 'clm-1277'],
      relatedStory: 'S014',
    },
    {
      heading: 'The hospital kept its own wall',
      paragraphs: [
        'Tampa General Hospital, on the island, deployed its AquaFence flood barrier for Helene and again for Milton. The hospital reports that the barrier kept floodwater out and that operations continued. Its central energy plant, finished in 2022, sits 33 feet above sea level.',
        'That is a campus story. Around the hospital, the streets, yards, and the airport took the water the gauges and the model describe.',
      ],
      references: ['clm-1261', 'clm-1262'],
      relatedStory: 'S007',
    },
    {
      heading: 'Milton pulled the water out',
      paragraphs: [
        'Hurricane Milton made landfall near Siesta Key at 8:30 p.m. Eastern time on October 9, as a Category 3 hurricane. At its closest, the center was about 22 nautical miles east of the island. That closest-approach figure is an estimate from the official track.',
        'This was not a surge flood on Davis Islands. Offshore winds drained the bay. East Bay fell to 5.64 feet below mean higher high water, or 4.78 feet below NAVD88, at 10:12 p.m. Eastern time on October 9. The highest level in the storm window was 1.05 feet above mean higher high water, before the storm arrived.',
        'The damage that night was wind and rain. Old Port Tampa recorded 64 knots sustained and an 80-knot gust. Tampa International recorded 53 knots sustained, an 83-knot gust, and 11.73 inches of rain. Hillsborough County ordered Zones A and B evacuated from 2:30 p.m. on October 7. On Davis Islands the flood program recorded 19 Milton claims, 8 with payment, totaling $152,011. Peter O. Knight took Milton wind damage on top of the Helene flooding.',
      ],
      references: ['clm-1278', 'clm-1222', 'clm-1279', 'clm-1280', 'clm-1281', 'clm-1284', 'clm-1285'],
    },
  ],
  S016: [
    {
      paragraphs: [
        'By the late 1930s the land boom was long over, and Davis Islands were still only partly a neighborhood. Stone & Webster’s company had finished the fill and held unsold property. Houses stood on some streets. Other blocks were still open ground.',
        'The Village that people know now, the shops along East Davis Boulevard, was not there yet. Neither were the residential streets that later covered the golf course at the south end of the island.',
      ],
      references: ['clm-2267', 'clm-3201', 'clm-9512'],
      relatedStory: 'S012',
    },
    {
      heading: 'One building, seventeen open lots',
      figure: 'ast-3240',
      paragraphs: [
        'The 1938-39 USDA aerial mosaic, flown from November 1938 to January 1939, shows the Village blocks from above. A large dark-roofed building occupies the Bay Isle parcel. It is the only building in those Village blocks.',
        'On the other 17 Village parcels the same mosaic shows open ground: no building. The present Village is a postwar build. The mosaic is a photograph, not a survey, and the outlines of today’s buildings were compared with it afterward.',
      ],
      references: ['clm-3201', 'clm-3202', 'clm-3203', 'clm-3204', 'clm-3205', 'clm-3206', 'clm-3207', 'clm-3208', 'clm-3209', 'clm-3210', 'clm-3211', 'clm-3212', 'clm-3213', 'clm-3214', 'clm-3215', 'clm-3216', 'clm-3217', 'clm-3218'],
      relatedStory: 'S003',
    },
    {
      heading: 'Stone & Webster’s long hold',
      paragraphs: [
        'Stone & Webster’s associates had taken over the unsold islands in 1926. The court account of that reorganization is the strongest record of the terms. The company that finished the improvements spent about $9 million on the job.',
        'Rodney Kite-Powell, citing the Tampa Morning Tribune of October 23, 1945, writes that W. Howard Frankland and three partners acquired Davis Islands, Inc. on October 22, 1945. The catalog still marks that sale as an unverified assertion. The date and the buyers come from that secondary account, not from a deed this project has opened.',
      ],
      references: ['clm-0077', 'clm-2267', 'clm-0089'],
    },
    {
      heading: 'East Davis fills in',
      paragraphs: [
        'Kite-Powell writes that Bay Isle, at 238 East Davis Boulevard, stood alone in the early 1950s. Buildings at 230 and 232 East Davis followed in 1950 and 1951. By 1956 there were 26 business addresses on East Davis Boulevard, including two service stations.',
        'Those counts come from city directories as Kite-Powell tabulated them. A directory address is not the same thing as a standing building, and the catalog marks the 1956 count as unverified. What the 1938 aerial already showed is simpler: the commercial street people now call the Village was still mostly empty lots around one building.',
        'A later photograph of the Bay Isle Building shows the Davis Island Super Market sign on it. The supermarket story of East Davis is told on its own.',
      ],
      references: ['clm-4249', 'clm-0101', 'clm-3201'],
      relatedStory: 'S003',
    },
    {
      heading: 'The golf course becomes streets',
      paragraphs: [
        'The nine-hole Davis Islands Golf Course, 3,060 yards, was designed by A. W. Tillinghast. Work began in late January 1927 under Stone & Webster. The course opened on December 31, 1928.',
        'Burnham v. Davis Islands, Inc., decided by the Florida Supreme Court in 1956, says Davis Islands, Inc. operated the course until December 31, 1954. On April 29, 1955, Davis Islands, Inc., Byars-Thompson, Inc., and co-owners recorded a plat dividing the former course. Older secondary accounts that close the course in 1950 are not the court record. Burnham said he had heard rumors of subdivision as early as 1950. Rumors are not the closing date.',
        'Kite-Powell writes that the city owned the course. The court opinion says the city never took possession. Both statements stay on the record.',
      ],
      references: ['clm-9512'],
      furtherReading: {
        id: 'src-9525',
        label: 'Read Burnham v. Davis Islands, Inc.',
      },
    },
    {
      heading: 'The clubhouse date is still open',
      paragraphs: [
        'The golf course and the country club building are not the same thing. Old Tampa Photos, a secondary compilation, says the clubhouse was put up for sale in 1964 and demolished in 1966.',
        'A University of South Florida catalog record dated 1973 shows “The Islands Restaurant at Davis Island Country Club,” with a sale sign on the lawn. The preview resembles the June 1932 Burgert photograph of the country club entrance: square tower, arched openings, arcade. That resemblance is an interpretation, not a confirmed identification. If the 1973 building is the clubhouse, the 1966 demolition date is wrong or refers to something else.',
        'Until the building is identified, the demolition year stays open.',
      ],
      references: ['cfl-1311'],
    },
    {
      heading: 'The neighborhood people recognize',
      paragraphs: [
        'The 1954 city auction sold lots on the former Spanish War memorial park tract, a different piece of land from the golf course. That sale has its own story.',
        'What changed after the war was the empty ground. The Village lots around Bay Isle filled with shops. The fairways became house lots. The half-empty boom island of the 1930s became the residential island and the commercial Village that later maps take for granted.',
      ],
      references: ['clm-2273', 'clm-3201', 'clm-9512', 'clm-4249'],
      relatedStory: 'S011',
    },
  ],
}
