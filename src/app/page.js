import Header from './components/Header'
import Hero from './components/Hero'
import MissionImpact from './components/MissionImpact'
import Campaigns from './components/Campaigns'
import About from './components/About'
import Stats from './components/Stats'
import News from './components/News'
// import Testimonials from './components/Testimonials'
import Newsletter from './components/Newsletter'
import Founder from './components/Founder'
import OurTeam from './components/OurTeam'
import Compliance from './components/Compliance'
import Contact from './components/ ContactUs'    
import Footer from './components/Footer'

export default function Page() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <About />
        <MissionImpact />
        <Campaigns />
        <News />
        <Newsletter />
        {/* <Testimonials /> */}
        <Stats />
        <Founder />
        <OurTeam />
        <Compliance />
        <Contact />
      </main>
      <Footer />
    </>
  )
}
