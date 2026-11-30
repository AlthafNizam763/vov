import type { Metadata } from "next";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ProjectsPageClient from "../components/ProjectsPageClient";

export const metadata: Metadata = {
  title: "Our Core Projects & Campaigns",
  description:
    "Explore Voice of the Voiceless's five core projects in Thiruvananthapuram, Kerala: Navapatham, Padana Veedhi, Niranjana, Karunya Hastham, and Thaliridam.",
  alternates: {
    canonical: "/projects",
  },
};

export default function ProjectsPage() {
  return (
    <>
      <Header />
      <main>
        <ProjectsPageClient />
      </main>
      <Footer />
    </>
  );
}
