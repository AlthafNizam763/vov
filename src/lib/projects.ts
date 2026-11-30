export type CoreProject = {
  id: string;
  number: string;
  title: string;
  category: string;
  subtitle: string;
  description: string;
  coordinators: string;
  image?: string;
  accent: "brand" | "accent";
};

export const CORE_PROJECTS: CoreProject[] = [
  {
    id: "navapatham",
    number: "01",
    title: "Navapatham (നവപഥം)",
    category: "Disability & Mobility (Includes Mission NMMS)",
    subtitle: "Restoring Independence Through Assistive Mobility",
    description:
      "Navapatham is our dedicated empowerment initiative for differently-abled individuals from underserved families. Through careful field verification, we identify deserving beneficiaries and equip them with NeoMotion electric mobility scooters, electric wheelchairs, and essential mobility aids—enabling them to travel independently, pursue livelihoods, and live with dignity.",
    coordinators:
      "Project Lead: Reshma • Field Support: Student Volunteer Team from PRS College of Nursing",
    image: "/images/mobility.jpg",
    accent: "accent",
  },
  {
    id: "padana-veedhi",
    number: "02",
    title: "Padana Veedhi (പഠന വീഥി)",
    category: "Education & Youth Empowerment",
    subtitle: "Bridging Financial Barriers to Quality Education",
    description:
      "Padana Veedhi ensures that no bright, motivated student is forced to drop out due to financial hardship. We identify deserving school and college students across Kerala and provide comprehensive educational support—including school kits, study materials, uniforms, and fee assistance—to keep their academic dreams alive.",
    coordinators: "Project Lead: Reshma • Co-Coordinators: Ishaq & Afzal",
    image: "/images/education.jpg",
    accent: "brand",
  },
  {
    id: "niranjana",
    number: "03",
    title: "Niranjana (നിരഞ്ജന)",
    category: "Hunger Relief & Hospital Support",
    subtitle: "Monthly Nutritional Support for Hospital Patients & Bystanders",
    description:
      "Launched on March 13, 2022, Niranjana is our continuous hunger-relief initiative serving patients and family bystanders at major public hospitals in Thiruvananthapuram, including the Regional Cancer Centre (RCC), SAT Hospital, and General Hospital. On the 13th of every month, our volunteers distribute nutritious meals with care and compassion.",
    coordinators:
      "Project Lead: Mohammed Ashiq • Co-Coordinators: Adarsh Balaramapuram (Board Member) & Aslama",
    image: "/images/meals.avif",
    accent: "accent",
  },
  {
    id: "karunya-hastham",
    number: "04",
    title: "Karunya Hastham (കാരുണ്യ ഹസ്തം)",
    category: "Healthcare & Medical Aid",
    subtitle: "Verified Critical Medical Assistance for Families in Crisis",
    description:
      "Karunya Hastham provides timely financial and medical aid to critically ill patients from economically vulnerable households. Every request undergoes thorough background verification and medical review by our advisory doctors to ensure donor contributions reach the most urgent and deserving cases.",
    coordinators:
      "Project Lead: Mohammed Ashiq • Medical Advisory Panel: Dr. Kailas & Dr. Faseela",
    accent: "brand",
  },
  {
    id: "thaliridam",
    number: "05",
    title: "Thaliridam (തളിരിടം)",
    category: "Flagship Infrastructure Vision",
    subtitle: "Building a Permanent Charity Village for Holistic Care",
    description:
      "Thaliridam is Voice of the Voiceless’s flagship long-term vision: acquiring dedicated land to establish a self-sustaining Charity Village in Thiruvananthapuram. Led directly by our Founder & Chairman, this sanctuary will serve as a permanent hub for rehabilitation, residential care, skill training, and community welfare.",
    coordinators: "Project Lead: Mohammed Azhar A (Founder & Chairman)",
    accent: "accent",
  },
];
