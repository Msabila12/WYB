/** Tanzania regions with the districts shown in the video; other regions get a sensible default list. */
export const DISTRICTS: Record<string, string[]> = {
  Arusha: ['Arusha', 'Arusha Urban', 'Karatu', 'Longido', 'Meru', 'Monduli', 'Ngorongoro'],
  'Dar es Salaam': ['Ilala', 'Kigamboni', 'Kinondoni', 'Temeke', 'Ubungo'],
  Dodoma: ['Bahi', 'Chamwino', 'Chemba', 'Dodoma Urban', 'Kondoa', 'Kongwa', 'Mpwapwa'],
  Geita: ['Bukombe', 'Chato', 'Geita', 'Geita Town', 'Mbogwe', "Nyang'hwale"],
  Iringa: ['Iringa Urban', 'Iringa Rural', 'Kilolo', 'Mafinga', 'Mufindi'],
  Kagera: ['Biharamulo', 'Bukoba Urban', 'Bukoba Rural', 'Karagwe', 'Muleba', 'Ngara'],
  Katavi: ['Mlele', 'Mpanda', 'Nsimbo'],
  Kigoma: ['Buhigwe', 'Kakonko', 'Kasulu', 'Kibondo', 'Kigoma Urban', 'Uvinza'],
  Kilimanjaro: ['Hai', 'Moshi Urban', 'Moshi Rural', 'Mwanga', 'Rombo', 'Same', 'Siha'],
  Lindi: ['Kilwa', 'Lindi Urban', 'Liwale', 'Nachingwea', 'Ruangwa'],
  Manyara: ['Babati', 'Hanang', 'Kiteto', 'Mbulu', 'Simanjiro'],
  Mara: ['Bunda', 'Musoma Urban', 'Musoma Rural', 'Serengeti', 'Tarime'],
  Mbeya: ['Chunya', 'Kyela', 'Mbarali', 'Mbeya Urban', 'Rungwe'],
  Morogoro: ['Gairo', 'Kilombero', 'Kilosa', 'Morogoro Urban', 'Morogoro Rural', 'Mvomero'],
  Mtwara: ['Masasi', 'Mtwara Urban', 'Nanyumbu', 'Newala', 'Tandahimba'],
  Mwanza: ['Ilemela', 'Kwimba', 'Magu', 'Nyamagana', 'Sengerema', 'Ukerewe'],
  Njombe: ['Ludewa', 'Makambako', 'Njombe Urban', 'Wanging’ombe'],
  'Pemba North': ['Micheweni', 'Wete'],
  'Pemba South': ['Chake Chake', 'Mkoani'],
  Pwani: ['Bagamoyo', 'Kibaha', 'Kisarawe', 'Mafia', 'Mkuranga', 'Rufiji'],
  Rukwa: ['Kalambo', 'Nkasi', 'Sumbawanga Urban', 'Sumbawanga Rural'],
  Ruvuma: ['Mbinga', 'Namtumbo', 'Songea Urban', 'Tunduru'],
  Shinyanga: ['Kahama', 'Kishapu', 'Shinyanga Urban', 'Shinyanga Rural'],
  Simiyu: ['Bariadi', 'Busega', 'Itilima', 'Maswa', 'Meatu'],
  Singida: ['Iramba', 'Manyoni', 'Singida Urban', 'Singida Rural'],
  Songwe: ['Ileje', 'Mbozi', 'Momba', 'Songwe'],
  Tabora: ['Igunga', 'Nzega', 'Sikonge', 'Tabora Urban', 'Urambo'],
  Tanga: ['Handeni', 'Korogwe', 'Lushoto', 'Muheza', 'Pangani', 'Tanga Urban'],
  'Unguja North': ['Kaskazini A', 'Kaskazini B'],
  'Unguja South': ['Kati', 'Kusini'],
  'Zanzibar Urban/West': ['Magharibi', 'Mjini'],
};
export const REGIONS = Object.keys(DISTRICTS).sort();

/** Wards offered as quick picks (free text is always accepted too). */
export const WARDS: Record<string, string[]> = {
  Kinondoni: ['Bunju', 'Hananasif', 'Kawe', 'Kigogo', 'Kijitonyama', 'Kinondoni', 'Kunduchi', 'Mabwepande', 'Magomeni', 'Makongo', 'Makumbusho', 'Mbezi Juu', 'Mbweni', 'Mwananyamala', 'Msasani'],
  Ilala: ['Buguruni', 'Chanika', 'Gerezani', 'Ilala', 'Jangwani', 'Kariakoo', 'Kinyerezi', 'Kipawa', 'Kisutu', 'Kitunda', 'Kivukoni', 'Kiwalani', 'Mchafukoge', 'Mchikichini', 'Msongola', 'Pugu', 'Segerea', 'Tabata', 'Ukonga', 'Upanga East'],
  Kigamboni: ['Kigamboni', 'Kimbiji', 'Mjimwema', 'Somangila', 'Vijibweni'],
  Temeke: ['Chang’ombe', 'Kurasini', 'Mbagala', 'Miburani', 'Tandika', 'Temeke', 'Yombo Vituka'],
  Ubungo: ['Goba', 'Kibamba', 'Mabibo', 'Makuburi', 'Manzese', 'Mbezi', 'Sinza', 'Ubungo'],
};
export const wardsFor = (district: string) => WARDS[district] ?? [];
