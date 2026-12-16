
import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Boxes,
  ChevronDown,
  CircleHelp,
  Database,
  FileSpreadsheet,
  GraduationCap,
  LifeBuoy,
  Network,
  Search,
  ShieldAlert,
  Truck,
  Video,
} from 'lucide-react'
import './help-support.css'

const guides = [
  {
    title: 'Getting started',
    description: 'Understand your workspace and set up your supply-chain data.',
    icon: BookOpen,
    category: 'Basics',
    steps: [
      'Open your workspace and review the Overview dashboard.',
      'Visit Supply Network to understand the suppliers, facilities, materials and routes in your workspace.',
      'Use Data Imports to upload supported spreadsheet data.',
      'Review imported records and resolve validation errors before proceeding.',
    ],
  },
  {
    title: 'Manage your supply network',
    description: 'Understand suppliers, facilities, materials and transport routes.',
    icon: Network,
    category: 'Workspace',
    steps: [
      'Open Supply Network from the sidebar.',
      'Review the available supplier, facility, material and route records.',
      'Check that relationships between entities are consistent.',
      'Keep source data accurate and up to date.',
    ],
  },
  {
    title: 'Record a disruption',
    description: 'Document operational events that could affect your supply chain.',
    icon: ShieldAlert,
    category: 'Operations',
    steps: [
      'Open Disruptions.',
      'Create a disruption and provide its type, affected entity and severity.',
      'Add a clear description based on the available evidence.',
      'Review the saved disruption and its current status.',
    ],
  },
  {
    title: 'Run a simulation',
    description: 'Explore possible consequences of a supply-chain disruption.',
    icon: Boxes,
    category: 'Analysis',
    steps: [
      'Open Simulations.',
      'Choose the relevant disruption and available scenario inputs.',
      'Run the simulation and wait for the results.',
      'Review affected entities, assumptions and limitations.',
      'Treat simulation results as decision support, not guaranteed predictions.',
    ],
  },
  {
    title: 'Review recovery plans',
    description: 'Evaluate proposed recovery strategies and approval status.',
    icon: Truck,
    category: 'Operations',
    steps: [
      'Open Recovery Plans.',
      'Select a recovery plan to inspect its proposed strategy.',
      'Review feasibility, evidence and any missing information.',
      'Check approval status before treating a proposal as authorized.',
      'Do not assume a proposed action has been executed.',
    ],
  },
  {
    title: 'Import workspace data',
    description: 'Upload spreadsheets and understand import results.',
    icon: FileSpreadsheet,
    category: 'Workspace',
    steps: [
      'Open Data Imports.',
      'Select the relevant import type and upload your file.',
      'Review validation results before relying on imported records.',
      'Check inserted, failed and skipped row counts.',
      'Correct errors in your source file and import again if necessary.',
    ],
  },
]

const faqs = [
  {
    question: 'Why is my workspace showing zero records?',
    answer:
      'Your workspace may not have any imported or manually created records yet. Open Data Imports and check the import history. Also verify that you are viewing the correct workspace.',
  },
  {
    question: 'Why did my spreadsheet import fail?',
    answer:
      'Check the file format, required columns, column names and data values. Review the import results for validation errors. Correct the original spreadsheet and retry the import.',
  },
  {
    question: 'What is the difference between a simulation and a recovery plan?',
    answer:
      'A simulation evaluates the potential impact of a scenario. A recovery plan presents proposed strategies and actions that can be reviewed by authorized workspace members.',
  },
  {
    question: 'Does RIPPLE automatically execute AI recommendations?',
    answer:
      'No. AI-generated recommendations are decision-support proposals. They must be reviewed and approved by an authorized human. A recommendation does not mean an action has been executed.',
  },
  {
    question: 'Why is some information marked unavailable?',
    answer:
      'RIPPLE avoids presenting missing information as confirmed facts. A value may be unavailable when the required source data or evidence has not been provided.',
  },
  {
    question: 'Why can I not import or edit some records?',
    answer:
      'Your workspace role may restrict certain actions. Owners, admins, analysts and viewers can have different permissions. Contact your workspace administrator if you believe your access is incorrect.',
  },
]

const resources = [
  {
    title: 'Supply Chain Management — 12-part video series',
    provider: 'Arizona State University · Free',
    description:
      'A structured introduction to procurement, manufacturing, logistics, integration and supply-chain performance.',
    type: 'Video series',
    icon: Video,
    url: 'https://wpcarey.asu.edu/supply-chain-management-degrees/videos',
  },
  {
    title: 'What is Supply Chain Management?',
    provider: 'ASU W. P. Carey School of Business',
    description:
      'An introductory video explaining how a simple product moves through a complex supply chain.',
    type: 'Video',
    icon: GraduationCap,
    url: 'https://www.youtube.com/watch?v=Mi1QBxVjZAw',
  },
  {
    title: 'Introduction to Supply Chain Risk Management',
    provider: 'Exiger · Registration required for full episode',
    description:
      'Learn about supplier ecosystems, risk categories and the foundations of risk management.',
    type: 'Video',
    icon: ShieldAlert,
    url: 'https://www.exiger.com/perspectives/introduction-to-supply-chain-risk-management/',
  },
]

type Guide = (typeof guides)[number]

export default function HelpSupport() {
  const [search, setSearch] = useState('')
  const [selectedGuide, setSelectedGuide] = useState<Guide | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  const filteredGuides = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return guides

    return guides.filter(item =>
      [
        item.title,
        item.description,
        item.category,
        ...item.steps,
      ].some(value => value.toLowerCase().includes(query)),
    )
  }, [search])

  const filteredFaqs = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return faqs

    return faqs.filter(item =>
      `${item.question} ${item.answer}`.toLowerCase().includes(query),
    )
  }, [search])

  return (
    <div className="help-page">
      <section className="help-hero">
        <div className="help-hero-content">
          <span className="help-kicker">
            <LifeBuoy size={14} /> RIPPLE RESOURCE CENTRE
          </span>
          <h2>How can we help?</h2>
          <p>
            Find practical guides, answers and learning resources
            to help you work confidently with RIPPLE.
          </p>

          <div className="help-search">
            <Search size={18} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search guides, questions and topics..."
              aria-label="Search help resources"
            />
            {search && (
              <button onClick={() => setSearch('')} aria-label="Clear search">
                Clear
              </button>
            )}
          </div>
          <span className="help-search-hint">
            Try "simulation", "import", "supplier" or "permissions"
          </span>
        </div>
        <div className="help-hero-art" aria-hidden="true">
          <div className="help-art-circle">
            <LifeBuoy size={74} strokeWidth={1.1} />
          </div>
          <span className="help-art-dot dot-one" />
          <span className="help-art-dot dot-two" />
          <span className="help-art-dot dot-three" />
        </div>
      </section>

      {selectedGuide ? (
        <section className="help-guide-detail">
          <button
            className="help-back"
            onClick={() => setSelectedGuide(null)}
          >
            ← All guides
          </button>
          <div className="help-detail-title">
            <div className="help-guide-icon">
              <selectedGuide.icon size={23} />
            </div>
            <div>
              <span className="help-category">{selectedGuide.category}</span>
              <h2>{selectedGuide.title}</h2>
              <p>{selectedGuide.description}</p>
            </div>
          </div>
          <h3>Step-by-step guide</h3>
          <ol className="help-steps">
            {selectedGuide.steps.map((step, index) => (
              <li key={step}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
          <div className="help-note">
            <CircleHelp size={17} />
            <p>
              Available actions may depend on your workspace role and
              the data configured in your workspace.
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="help-section">
            <div className="help-section-heading">
              <div>
                <span className="help-section-label">LEARN THE PLATFORM</span>
                <h2>Guides and documentation</h2>
                <p>Step-by-step help for the main RIPPLE modules.</p>
              </div>
              <span className="help-count">
                {filteredGuides.length} guides
              </span>
            </div>

            {filteredGuides.length ? (
              <div className="help-guide-grid">
                {filteredGuides.map(guide => {
                  const Icon = guide.icon
                  return (
                    <button
                      className="help-guide-card"
                      key={guide.title}
                      onClick={() => setSelectedGuide(guide)}
                    >
                      <div className="help-guide-card-top">
                        <div className="help-guide-icon">
                          <Icon size={20} />
                        </div>
                        <span className="help-category">{guide.category}</span>
                      </div>
                      <h3>{guide.title}</h3>
                      <p>{guide.description}</p>
                      <span className="help-card-link">
                        Read guide <ArrowUpRight size={15} />
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="help-empty">
                No guides match "{search}". Try another search.
              </div>
            )}
          </section>

          <section className="help-section">
            <div className="help-section-heading">
              <div>
                <span className="help-section-label">QUICK ANSWERS</span>
                <h2>Frequently asked questions</h2>
                <p>Answers to common workspace and platform questions.</p>
              </div>
            </div>

            <div className="help-faq-list">
              {filteredFaqs.length ? filteredFaqs.map((faq, index) => (
                <div className="help-faq-item" key={faq.question}>
                  <button
                    className="help-faq-question"
                    onClick={() =>
                      setOpenFaq(openFaq === index ? null : index)
                    }
                    aria-expanded={openFaq === index}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      size={18}
                      className={openFaq === index ? 'rotated' : ''}
                    />
                  </button>
                  {openFaq === index && (
                    <p className="help-faq-answer">{faq.answer}</p>
                  )}
                </div>
              )) : (
                <div className="help-empty">
                  No matching questions found.
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <section className="help-section">
        <div className="help-section-heading">
          <div>
            <span className="help-section-label">KEEP LEARNING</span>
            <h2>External learning resources</h2>
            <p>
              Selected educational material from established
              supply-chain learning providers.
            </p>
          </div>
        </div>

        <div className="help-resource-list">
          {resources.map(resource => {
            const Icon = resource.icon
            return (
              <a
                className="help-resource"
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                key={resource.title}
              >
                <div className="help-resource-icon">
                  <Icon size={20} />
                </div>
                <div className="help-resource-content">
                  <span>{resource.type}</span>
                  <h3>{resource.title}</h3>
                  <p>{resource.description}</p>
                  <small>{resource.provider}</small>
                </div>
                <ArrowUpRight size={18} />
              </a>
            )
          })}
        </div>
      </section>

      <section className="help-contact">
        <div className="help-contact-icon">
          <Database size={23} />
        </div>
        <div>
          <h2>Need more help?</h2>
          <p>
            For account access or workspace permission issues,
            contact your workspace administrator.
          </p>
          <small>
            Direct support-ticket submission is not enabled yet.
            We will add it when a secure ticket-storage workflow is ready.
          </small>
        </div>
      </section>

      <footer className="help-footer">
        <span>RIPPLE Help Centre</span>
        <span>External resources are provided for educational purposes.</span>
      </footer>
    </div>
  )
}
