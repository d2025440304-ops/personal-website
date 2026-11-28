import Nav from './components/Nav'
import Hero from './components/Hero'
import About from './components/About'
import Skills from './components/Skills'
import Projects from './components/Projects'
import Contact from './components/Contact'

/**
 * 应用根组件
 * 按页面结构自上而下组装各板块；
 * 每个板块是独立组件，填内容时只改对应文件
 */
function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <About />
        <Skills />
        <Projects />
      </main>
      <Contact />
    </>
  )
}

export default App
