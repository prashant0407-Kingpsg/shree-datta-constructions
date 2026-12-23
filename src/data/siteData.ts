import type { GalleryItem } from '../types';

export const COMPANY_INFO = {
  name: 'Shree Datta Constructions',
  tagline: 'Plan Today, Build Tomorrow.',
  engineer: 'Er. Rhutika R Rhatankar',
  credential: 'B.Tech Civil Engineering',
  location: 'Mangalwar Peth, Kolhapur, Maharashtra',
  shortLocation: 'Mangalwar Peth, Kolhapur',
  phoneDisplay: '9851505007',
  phoneHref: 'tel:+919851505007',
  whatsappHref: 'https://wa.me/919851505007',
  whatsappGroupFallback: 'https://chat.whatsapp.com/HD0N2RuMj0r7p0JnvGpy09?mode=gi_t',
  instagramUrl: 'https://www.instagram.com/shree_dattaconstructions/',
  instagramHandle: '@shree_dattaconstructions',
  mapsUrl: 'https://www.google.com/maps/place/Mangalwar+Peth,+Kolhapur,+Maharashtra',
  mapsEmbedUrl:
    'https://www.google.com/maps?q=Mangalwar+Peth,+Kolhapur,+Maharashtra&output=embed',
};

export const IMAGES = {
  heroBg: '/assets/aistudio/hero-bg_87be00ca.jpeg',
  residentialHome: '/assets/aistudio/residential-family-home_f1d9f9bd.jpg',
  interiorLiving: '/assets/aistudio/interior-living-room_55a93aa5.jpg',
  exteriorVilla: '/assets/aistudio/exterior-villa-elevation_add176fc.jpg',
  floorPlan: '/assets/aistudio/floor-plan-drafting_0e1f238b.jpg',
  interiorLounge: '/assets/aistudio/interior-lounge-design_5cc723a3.jpg',
  workingDrawing: '/assets/aistudio/working-drawing-blueprint_b5b360da.jpg',
  commercialBuilding: '/src/assets/images/commercial_building_exterior_1798051850376.jpg',
  buildingRenovation: '/src/assets/images/building_renovation_modern_1798051852327.jpg',
  civilSite: '/src/assets/images/civil_engineering_site_1798051851321.jpg',
  draftingStudio: '/src/assets/images/architectural_drafting_studio_1798051853165.jpg',
};

export const HERO_HIGHLIGHTS = [
  { value: 'Residential & Commercial', label: 'Project Scope' },
  { value: '2D CAD & 3D Views', label: 'Planning & Visuals' },
  { value: 'End-to-End Drawings', label: 'Contractor Ready' },
  { value: 'Kolhapur Region', label: 'Local Site Support' },
];

export interface ServiceItem {
  num: string;
  title: string;
  description: string;
  icon:
    | 'PenTool'
    | 'LayoutGrid'
    | 'Armchair'
    | 'Building2'
    | 'Sofa'
    | 'Zap'
    | 'Droplets'
    | 'Compass';
  projectType: string;
}

export const CORE_SERVICES: ServiceItem[] = [
  {
    num: '01',
    title: 'AutoCAD Planning',
    description:
      'Standards-compliant CAD drafting delivering dimensionally accurate, buildable site and floor plans.',
    icon: 'PenTool',
    projectType: 'AutoCAD Planning',
  },
  {
    num: '02',
    title: '2D Planning',
    description:
      'Practical room layouts engineered for natural ventilation, daylight, Vastu alignment, and smooth circulation.',
    icon: 'LayoutGrid',
    projectType: '2D Planning',
  },
  {
    num: '03',
    title: '3D Interior Design',
    description:
      'Photoreal interior visualisations so homeowners can review textures, lighting, and finishes before execution.',
    icon: 'Armchair',
    projectType: '3D Interior Design',
  },
  {
    num: '04',
    title: '3D Elevation & Exterior',
    description:
      'Contemporary facade studies balancing proportion, material contrast, shadow lines, and curb appeal.',
    icon: 'Building2',
    projectType: '3D Elevation / Exterior Design',
  },
  {
    num: '05',
    title: 'Furniture Layout & Detailing',
    description:
      'Measured joinery sheets and furniture plans maximizing storage and everyday comfort across every room.',
    icon: 'Sofa',
    projectType: 'Furniture Layout & Detailing',
  },
  {
    num: '06',
    title: 'Electrical Layout',
    description:
      'Code-aligned lighting, power point, inverter, and earthing layouts reducing on-site rework and clutter.',
    icon: 'Zap',
    projectType: 'Electrical Layout',
  },
  {
    num: '07',
    title: 'Plumbing Layout',
    description:
      'Clean water-supply, overhead tank, drainage, and rainwater routing designed for easy maintenance.',
    icon: 'Droplets',
    projectType: 'Plumbing Layout',
  },
  {
    num: '08',
    title: 'Working Drawings',
    description:
      'Complete structural, slab, column, and execution drawings handed over ready for contractor billing and build.',
    icon: 'Compass',
    projectType: 'Working Drawings',
  },
];

export interface SpecialtySectionData {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  points: string[];
  image: string;
  imageAlt: string;
  projectType: string;
  reverse?: boolean;
  surface: 'white' | 'light';
}

export const SPECIALTY_SECTIONS: SpecialtySectionData[] = [
  {
    id: 'residential',
    kicker: 'Residential Construction',
    title: 'Custom bungalows and family homes built around how you live.',
    summary:
      'From initial plot setback analysis to RCC structural framing and turnkey finishing guidance, we plan resilient homes tailored to Kolhapur climate and family needs.',
    points: [
      'G+1, G+2 bungalows, duplex homes, and multi-unit residences',
      'Plot utilization, ventilation, and daylight-optimized 2D plans',
      'RCC structural coordination and staged site inspection',
    ],
    image: IMAGES.residentialHome,
    imageAlt:
      'Contemporary white residential family home with corner glazing designed by Shree Datta Constructions',
    projectType: '2D Planning',
    surface: 'light',
  },
  {
    id: 'commercial',
    kicker: 'Commercial Construction',
    title: 'Durable commercial spaces engineered for footfall and long-term value.',
    summary:
      'Offices, clinics, showrooms, and mixed-use buildings planned with efficient structural grids, clear service shafts, accessible circulation, and compliant facades.',
    points: [
      'Retail frontages, office floors, and mixed-use structural layouts',
      'Parking flow, fire egress, and coordinated MEP service routing',
      'Clear material schedules supporting disciplined project budgets',
    ],
    image: IMAGES.commercialBuilding,
    imageAlt: 'Modern mid-rise commercial office and retail building with concrete, steel framing, and glass facade',
    projectType: 'Working Drawings',
    reverse: true,
    surface: 'white',
  },
  {
    id: 'interiors',
    kicker: 'Interior Design',
    title: 'Calm, functional interiors previewed in 3D before work begins.',
    summary:
      'We pair spatial planning with detailed false-ceiling, lighting, kitchen, wardrobe, and wall-panelling drawings so site execution matches the approved render.',
    points: [
      'Living rooms, modular kitchens, master suites, and office interiors',
      '3D views for lighting mood, flooring, veneer, and color selection',
      'Carpenter-ready joinery and electrical point coordination drawings',
    ],
    image: IMAGES.interiorLiving,
    imageAlt: 'Warm minimal living room interior design with cove ceiling lighting and modern sofa',
    projectType: '3D Interior Design',
    surface: 'light',
  },
  {
    id: 'renovation',
    kicker: 'Building Renovation',
    title: 'Structural upgrades and modern facade transformations without guesswork.',
    summary:
      'Breathing new life into older homes and commercial properties through safe assessment, layout reconfiguration, waterproofing, and contemporary exterior resurfacing.',
    points: [
      'Facade modernization with louvers, glazing, and exterior textures',
      'Internal wall modifications backed by civil engineering review',
      'Waterproofing, plumbing renewals, and electrical system upgrades',
    ],
    image: IMAGES.buildingRenovation,
    imageAlt: 'Modernized residential building facade with crisp off-white plaster, warm wood louvers, and glass balcony',
    projectType: '3D Elevation / Exterior Design',
    reverse: true,
    surface: 'white',
  },
  {
    id: 'civil-engineering',
    kicker: 'Civil Engineering',
    title: 'Disciplined technical drawings and site supervision for stronger structures.',
    summary:
      'Led by a B.Tech Civil Engineer, every drawing sheet translates architectural intent into clear dimensions, reinforcement details, and practical construction methodology.',
    points: [
      'AutoCAD submission sets and detailed contractor working drawings',
      'Foundation, footing, beam, column, and slab coordination checks',
      'Quantity clarity and periodic on-site technical consultation',
    ],
    image: IMAGES.workingDrawing,
    imageAlt: 'Detailed structural working drawing blueprint sheet prepared for site execution',
    projectType: 'Working Drawings',
    surface: 'light',
  },
];

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-1',
    category: 'Residential',
    title: 'Contemporary Family Home',
    location: 'Kolhapur',
    scope: 'Planning & Elevation',
    img: IMAGES.residentialHome,
    alt: 'Contemporary white residential family home with corner glazing designed by Shree Datta Constructions',
    description:
      'A clean-lined family residence where the massing, corner glazing, and daylight apertures are resolved at the planning stage.',
  },
  {
    id: 'gal-2',
    category: 'Interior',
    title: 'Warm Minimal Living Room',
    location: 'Kolhapur',
    scope: '3D Interior Design',
    img: IMAGES.interiorLiving,
    alt: 'Warm minimal living room interior design with cove ceiling lighting and modern sofa',
    description:
      'A balanced living space pairing recessed cove lighting, bespoke shelving, and a calm furniture circulation plan.',
  },
  {
    id: 'gal-3',
    category: 'Exterior',
    title: 'Modern Villa Elevation',
    location: 'Kolhapur Region',
    scope: '3D Elevation & Landscaping',
    img: IMAGES.exteriorVilla,
    alt: 'Modern stone and glass villa 3D exterior elevation with landscaped lawn and pool',
    description:
      'Stone and glass villa elevation study exploring layered cantilevers, deep shadow lines, and outdoor living transitions.',
    featured: true,
  },
  {
    id: 'gal-4',
    category: '2D Planning',
    title: 'Detailed Floor Plan',
    location: 'Mangalwar Peth, Kolhapur',
    scope: '2D AutoCAD Drafting',
    img: IMAGES.floorPlan,
    alt: 'Detailed architectural 2D floor plan drafting sheet with scale ruler and pencil',
    description:
      'Dimensionally coordinated floor plan resolving room adjacencies, structural offsets, cross-ventilation, and stair geometry.',
  },
  {
    id: 'gal-5',
    category: 'Interior',
    title: 'Statement Lounge Design',
    location: 'Kolhapur',
    scope: 'Interior Detailing',
    img: IMAGES.interiorLounge,
    alt: 'Statement lounge interior featuring panelled accent wall and ring chandelier lighting',
    description:
      'Refined lounge interior centred on classic wall mouldings, soft neutral upholstery, and layered ring pendant lighting.',
    featured: true,
  },
  {
    id: 'gal-6',
    category: 'Working Drawings',
    title: 'Structural Working Set',
    location: 'Kolhapur',
    scope: 'Execution Drawings',
    img: IMAGES.workingDrawing,
    alt: 'Detailed structural working drawing blueprint sheet prepared for site execution',
    description:
      'Comprehensive working drawing sheet documenting elevations, plans, and detailing for direct handover to the site team.',
  },
];

export const GALLERY_CATEGORIES = [
  'All',
  'Residential',
  'Interior',
  'Exterior',
  '2D Planning',
  'Working Drawings',
];

export const WHY_CHOOSE_ITEMS = [
  {
    num: '01',
    title: 'B.Tech Civil Engineering Expertise',
    description:
      'Every project is directed by Er. Rhutika R Rhatankar, uniting structural understanding with thoughtful architectural planning.',
  },
  {
    num: '02',
    title: 'Contractor-Ready Working Drawings',
    description:
      'Clear, dimensioned CAD sheets eliminate site confusion, reduce material wastage, and prevent costly mid-build rework.',
  },
  {
    num: '03',
    title: 'Realistic 3D Previews First',
    description:
      'Evaluate exterior elevations, interior materials, and lighting moods clearly before committing on-site budgets.',
  },
  {
    num: '04',
    title: 'Practical Buildability',
    description:
      'Designs respect local Kolhapur site conditions, drainage, natural light, and maintainable finishes over passing trends.',
  },
  {
    num: '05',
    title: 'Coordinated MEP Planning',
    description:
      'Electrical and plumbing layouts are aligned alongside floor plans from day one so structural walls remain intact.',
  },
  {
    num: '06',
    title: 'Transparent Client Process',
    description:
      'Direct communication, structured milestone reviews, and responsive site guidance from first sketch to completion.',
  },
];

export const WORK_PROCESS_STEPS = [
  {
    num: '01',
    title: 'Initial Consultation',
    description:
      'We discuss your plot dimensions, space priorities, architectural preferences, and target budget.',
  },
  {
    num: '02',
    title: 'Site & Requirement Review',
    description:
      'Assessing orientation, access, neighbouring structures, drainage slopes, and practical constraints.',
  },
  {
    num: '03',
    title: '2D Planning & 3D Design',
    description:
      'Iterative floor plan options followed by photoreal 3D elevation and interior visualisations for approval.',
  },
  {
    num: '04',
    title: 'Detailed Working Drawings',
    description:
      'Preparing buildable AutoCAD sets including furniture, electrical, plumbing, and structural coordination sheets.',
  },
  {
    num: '05',
    title: 'Execution Guidance',
    description:
      'Ongoing technical clarity and site support with your contractor to ensure the finished space matches the plan.',
  },
];

export const TESTIMONIALS = [
  {
    quote:
      'Er. Rhutika delivered a 2BHK floor plan that finally made our narrow plot feel bright and spacious. Having complete electrical and plumbing sheets before construction saved us weeks of confusion on site.',
    author: 'Prashant Kulkarni',
    role: 'Homeowner · 2D Planning & Working Drawings',
    location: 'Mangalwar Peth, Kolhapur',
  },
  {
    quote:
      'The 3D elevation and interior views matched our finished bungalow almost identically. Our contractor appreciated how clear every dimension and detail sheet was from day one.',
    author: 'Snehal Deshmukh',
    role: 'Villa Client · Residential Design',
    location: 'Rajarampuri, Kolhapur',
  },
  {
    quote:
      'Professional, calm, and technically thorough. During our commercial office renovation, she identified layout improvements that increased usable workspace while keeping costs disciplined.',
    author: 'Amit Patil',
    role: 'Business Owner · Commercial Renovation',
    location: 'Shahupuri, Kolhapur',
  },
];

export const PROJECT_TYPE_OPTIONS = [
  'AutoCAD Planning',
  '2D Planning',
  '3D Interior Design',
  '3D Elevation / Exterior Design',
  'Furniture Layout & Detailing',
  'Electrical Layout',
  'Plumbing Layout',
  'Working Drawings',
  'Residential Construction',
  'Commercial Construction',
  'Building Renovation',
  'Other',
];
