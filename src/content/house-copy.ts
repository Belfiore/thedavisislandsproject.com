// The words readers see for the documented houses and their timeline. Research writes its own
// summaries for checking against its sources (dp-davis-houses-compiled.json); these say the same
// facts plainly. Nothing here may state more than the research row or its sources do.

/** One short history for each documented house, by slug. */
export const houseStories: Record<string, string> = {
  '32-aegean-ave':
    'D. P. Davis was living here with his two sons by August 1925, across from his company’s Administration Building. They stayed until May 1926, when his new villa on West Davis Boulevard was ready. The house was torn down after Hurricane Helene.',
  '116-w-davis-blvd':
    'Davis built this $40,000 villa for himself. Franklin O. Adams, Jr. designed it, and Davis lived here from May to August 1926. Howard G. Philbrook, president of the company that took over the islands, lived here next, until 1930. In July 2025 the City’s Historic Preservation Commission voted 4-0 to allow its demolition.',
  '36-aegean-ave':
    'Martin L. Hampton designed this house for Lauriston G. Moore, an officer of Davis’s company, and Logan Brothers built it for $15,000. The company showed it off as a model home to help sell lots. The Tampa Tribune had it photographed on June 9, 1925, and it is still standing.',
  '301-caspian-st':
    'Franklin O. Adams, Jr. designed this $40,000 house for Arthur Y. Milam, vice president of Davis’s company. Davis wanted his executives living on the islands. It was finished in July 1926 and is still standing.',
  '100-w-davis-blvd':
    'This started as two $8,000 houses, numbers 98 and 100, permitted in September 1925. They were still unsold after the 1926 bust, so the company that replaced Davis’s had Franklin O. Adams, Jr. join them into one house in 1927. The Tampa Tribune named it House of the Year in 1935. It is still standing.',
  '131-w-davis-blvd':
    'This started as two $8,000 houses, numbers 129 and 131, permitted in September 1925. They were still unsold when Stone & Webster took over the islands. Thomas J. Hanlon, one of its executives, bought them in November 1928 and had Franklin O. Adams, Jr. join them into one. It is still standing, with later changes.',
  '36-columbia-dr':
    'Newspapers in 1926 called this house La Torreta. Martin L. Hampton designed it for Herbert C. Draper, a broker, and it cost $20,000. Draper gave it up to the islands’ new owners after the bust, and it was sold again in 1930. It is still standing.',
  '53-aegean-ave':
    'A small $7,000 vacation cottage, started in June 1925 and finished by July 1926. It did not sell until 1929. Its lot is now part of 55 Aegean Avenue.',
  '59-aegean-ave':
    'Tracy Goble, a realtor, built this house to sell for $8,000. It was ready in May 1926, and James and Maud Harmon came in 1927. It is still standing.',
  '190-bosphorous-ave':
    'Built to sell in 1926 for $9,800, to a design by Schumacher & Winkler. David E. Smiley, editor of the Tampa Daily Times, lived here from 1935 to 1940. It is still standing.',
  '202-blanca-ave':
    'W. H. Schumacher designed this large house for William C. Zickgraff, a lumber dealer. It was finished in November 1926 at a reported cost of $40,000. It was torn down after a permit issued in December 2021, and the lot was rebuilt in 2025.',
  '97-adriatic-ave':
    'Robert Glenn, a downtown clothing merchant, had this house built in 1927 for $15,000. G. Wollenweber designed it and G. T. Cohan built it. The Burgert Brothers photographed it that June. It is still standing.',
  '132-baltic-cir':
    'Built to sell in 1927 for $9,800, in the style of a Spanish farmhouse. It did not sell until 1931. It is still standing.',
  '220-blanca-ave':
    'Schumacher & Winkler designed this house for John F. Weissinger, who managed a sawmill. It was built in 1927 for $18,650 and is still standing.',
  '84-adalia-ave':
    'This waterfront house was built in 1928 for $29,000. Harry G. Warner, an attorney, lived here first, and Cody Fowler lived here from 1941. It was torn down after a permit issued in September 2015.',
  '124-baltic-cir':
    'Known as the Pelican House. It was built to sell in 1928, was foreclosed on in 1930, and sat empty until 1935. It was torn down after a permit issued in March 2017, and the lot was rebuilt in 2019.',
  '125-baltic-cir':
    'William C. Zickgraff built this $10,500 house to sell in 1928. Cody Fowler, a prominent Tampa attorney, bought it in 1929. It is still standing.',
  '200-corsica-st':
    'A large $30,000 house on three lots, started in March 1928 to sell. It sat empty until 1933. It is still standing.',
  '418-blanca-ave':
    'Franklin O. Adams, Jr. designed this $9,500 house for John T. Bize, a bank cashier. It was built in 1928. It was damaged in the 2024 storms, and its demolition permit was issued in December 2025.',
  '161-bosphorous-ave':
    'Frank Winn designed this Mission Revival house for Mrs. Mamie McManus in 1931. The building permit put the cost at $25,000. It is still standing.',
}

/** The houses' dated events, by research's event id. */
export const houseEvents: Record<string, string> = {
  'evt-9401': 'Davis hires the Miami architect Martin L. Hampton to design the first buildings.',
  'evt-9402':
    'The first building contracts are awarded. Franklin O. Adams, Jr. of Tampa is named to represent Hampton.',
  'evt-9403': 'The model home at 36 Aegean Avenue is photographed for the Tampa Tribune, nearly finished.',
  'evt-9404': 'Davis gets a permit for his own $40,000 villa at 116 West Davis Boulevard.',
  'evt-9405': 'Permits are issued for two pairs of $8,000 houses on West Davis Boulevard, built to sell.',
  'evt-9406': 'The year ends with 64 building permits issued on the islands.',
  'evt-9407': 'Davis’s villa is ready, and he moves there from 32 Aegean Avenue.',
  'evt-9408': 'Stone & Webster takes control of the islands. Davis leaves the villa.',
  'evt-9409': 'Davis is lost at sea. By the end of the year 60 houses on the islands are ready to live in.',
  'evt-9410': 'The unsold pairs on West Davis Boulevard are each joined into a single house.',
  'evt-9411':
    'The islands’ Mediterranean Revival buildings go on the National Register of Historic Places. By November, 19 houses are listed.',
  'evt-9412': 'Three listed houses are torn down: 84 Adalia in 2015, 124 Baltic in 2017 and 202 Blanca in 2021.',
  'evt-9413': 'After Hurricane Helene, a demolition permit is issued for Davis’s first island home, 32 Aegean Avenue.',
  'evt-9414': 'A demolition permit is issued for Davis’s villa, a month after the City’s preservation commission allows it.',
  'evt-9415': 'A demolition permit is issued for 418 Blanca Avenue, damaged in the 2024 storms.',
}

/** Where the records disagree, for the notes under View sources. */
export const houseNotes: Record<string, string> = {
  'cfl-9401':
    'City records show the lot at 53 Aegean Avenue merged into 55 Aegean Avenue, with buildings from 1997. The National Register still lists the house, and a photograph dated 2007 carries its address, so we give no year for its demolition.',
  'cfl-9402':
    'A county permit list has a 2007 demolition permit for 220 Blanca Avenue. The county and the City both show the 1927 house still standing.',
  'cfl-9403':
    'The Tampa Tribune gave the cost of 202 Blanca Avenue as $50,000 in March 1926 and $40,000 when it was finished that November. We use the later figure.',
  'cfl-9404':
    'The National Register forms count the early houses in different ways: 64 building permits by the end of 1925, 55 houses built in the first year, and 60 houses ready by the end of 1926.',
}
