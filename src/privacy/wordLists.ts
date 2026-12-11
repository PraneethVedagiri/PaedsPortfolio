// Guard layer 3 word lists.
//
// INTERIM: the spec asks for open public datasets (for example ONS baby-name statistics,
// Ordnance Survey place names and NHS organisation data), whose licences must be confirmed
// before they are bundled. Until then these short built-in lists cover the most common
// UK first names and larger places. Matching is case-sensitive (capitalised words only).

export const COMMON_FIRST_NAMES: string[] = (
  'Oliver George Arthur Noah Muhammad Mohammed Leo Oscar Harry Archie Jack Henry Charlie Freddie Theodore Theo ' +
  'Thomas Finley Alfie Isaac Teddy Jacob Joshua Lucas Edward James William Alexander Logan Max Ethan Elijah Adam ' +
  'Daniel Samuel Joseph Benjamin Sebastian Reggie Toby Louie Ezra Rory Albie Jude Mason Dylan Riley Hugo Ronnie ' +
  'Liam Ryan Kai Zachary Aaron Harrison Jayden Tyler Callum Connor Kieran Lewis Luke Matthew Michael Nathan ' +
  'Owen Patrick Paul Peter Richard Robert Scott Sean Stephen Steven Andrew Anthony Ben Chris Christopher David ' +
  'Gary Ian John Jonathan Kevin Mark Martin Neil Simon Tom Craig Darren Jamie Jordan Kyle Lee Mohammad Ahmed Ali ' +
  'Hassan Ibrahim Yusuf Omar Amir Ravi Raj Arjun Rohan Krishna Olivia Amelia Isla Ava Ivy Freya Lily Florence ' +
  'Mia Willow Rosie Sophia Isabella Grace Daisy Sienna Poppy Elsie Emily Ella Evelyn Phoebe Sofia Evie Charlotte ' +
  'Harper Millie Matilda Maya Sophie Alice Emilia Isabelle Ruby Luna Maisie Aria Penelope Mila Bonnie Eva Hallie ' +
  'Eliza Ada Violet Esme Arabella Imogen Jessica Lucy Chloe Hannah Holly Megan Lauren Amy Rebecca Katie Laura ' +
  'Sarah Rachel Emma Gemma Hayley Jade Leah Natalie Nicola Stacey Kelly Zoe Abigail Bethany Courtney Danielle ' +
  'Elizabeth Georgia Jasmine Kayla Paige Shannon Tia Fatima Aisha Zara Zainab Maryam Amira Hafsa Ayesha Priya ' +
  'Anya Precious Blessing Mary Margaret Susan Karen Lisa Michelle Claire Joanne Julie Helen Angela Tracey Donna ' +
  'Jennifer Kerry Louise Victoria Kirsty Carly Jenna Kayleigh Tanya Wendy'
).split(' ');

export const UK_PLACES: string[] = (
  'London|Birmingham|Manchester|Liverpool|Leeds|Sheffield|Bristol|Newcastle|Nottingham|Leicester|Coventry|' +
  'Bradford|Stoke|Wolverhampton|Plymouth|Southampton|Portsmouth|Reading|Derby|Sunderland|Brighton|Hull|' +
  'Preston|Blackpool|Bolton|Wigan|Stockport|Oldham|Rochdale|Salford|Bury|Warrington|Blackburn|Burnley|' +
  'Middlesbrough|Gateshead|Durham|York|Doncaster|Rotherham|Barnsley|Wakefield|Huddersfield|Halifax|' +
  'Lincoln|Norwich|Ipswich|Cambridge|Oxford|Luton|Milton Keynes|Northampton|Peterborough|Swindon|' +
  'Gloucester|Cheltenham|Bath|Exeter|Torquay|Truro|Bournemouth|Poole|Salisbury|Winchester|Basingstoke|' +
  'Guildford|Crawley|Maidstone|Canterbury|Dover|Chelmsford|Colchester|Southend|Watford|St Albans|' +
  'Stevenage|Croydon|Harrow|Ealing|Hackney|Lewisham|Southwark|Lambeth|Camden|Islington|Westminster|' +
  'Tower Hamlets|Newham|Barnet|Enfield|Haringey|Brent|Hounslow|Hillingdon|Kingston|Sutton|Epsom|Epsom and Ewell|Bromley|' +
  'Wimbledon|Tooting|Whitechapel|Stratford|Woolwich|Greenwich|Carlisle|Lancaster|Chester|Shrewsbury|' +
  'Telford|Worcester|Hereford|Walsall|Dudley|Sandwell|Solihull|Telford|Cardiff|Swansea|Newport|Wrexham|' +
  'Bangor|Aberystwyth|Edinburgh|Glasgow|Aberdeen|Dundee|Inverness|Stirling|Perth|Paisley|Belfast|Derry|' +
  'Londonderry|Lisburn|Newry|Armagh'
).split('|');

/** Medical eponyms that are never names in this context (spec: "Kawasaki", "Down syndrome"). */
export const MEDICAL_EPONYMS: string[] = (
  'Kawasaki Crohn Crohn\'s Henoch Schönlein Schonlein Henoch-Schönlein Henoch-Schonlein Noonan Marfan Hirschsprung ' +
  'Hirschsprung\'s Perthes Wilms Hodgkin Kernig Brudzinski Apgar Guthrie Duchenne Prader Angelman Patau DiGeorge ' +
  'Klinefelter Fallot Ebstein Eisenmenger Ortolani Galeazzi Trendelenburg Gillick Caldicott Meckel Meckel\'s Reye ' +
  'Reye\'s Sydenham Tourette Asperger Rett Gaucher Pompe Fabry Guillain Barré Barre Alport Bartter Gitelman Fanconi ' +
  'Coombs Coxsackie Lyme Mantoux Heimlich Seldinger Broselow Centor Snellen Ziehl Neelsen Pavlik Nissen Kasai Ramstedt'
).split(' ');
