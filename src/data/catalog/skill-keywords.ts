/**
 * Keyword → skill map used to tag catalog courses from their descriptions.
 * Edit freely: add keywords, add skills, or change names. Matching is case-insensitive and
 * whole-word (so "SQL" won't match inside another word; "statistic" matches "statistical").
 *
 * `onet` is the matching O*NET element (https://www.onetonline.org), so course skills can line
 * up with job skills: type is O*NET's category (Skills, Knowledge, or Technology Skills).
 */
export interface SkillDefinition {
  /** Short name shown in the app. */
  name: string
  /** Left out for tools and skills we haven't matched to O*NET yet. */
  onet?: { type: 'Skill' | 'Knowledge' | 'Technology'; element: string }
  /** Words or phrases that suggest the course builds this skill. A trailing * matches word endings. */
  keywords: string[]
  /** Keywords that must match capital letters exactly (for "R", so the word "r" isn't a match). */
  exactCaseKeywords?: string[]
}

export const SKILL_KEYWORDS: SkillDefinition[] = [
  {
    name: 'Economic Analysis',
    onet: { type: 'Knowledge', element: 'Economics and Accounting' },
    keywords: ['economic*', 'microeconomic*', 'macroeconomic*', 'supply and demand', 'market structure*', 'monetary', 'fiscal', 'inflation', 'international trade', 'labor market*'],
  },
  {
    name: 'Statistics',
    onet: { type: 'Knowledge', element: 'Mathematics' },
    keywords: ['statistic*', 'regression', 'probability', 'hypothesis test*', 'sampling', 'inference', 'econometric*', 'variance'],
  },
  {
    name: 'Mathematics',
    onet: { type: 'Skill', element: 'Mathematics' },
    keywords: ['calculus', 'algebra', 'mathematical', 'optimization', 'derivative*', 'quantitative method*'],
  },
  {
    name: 'Data Analysis',
    onet: { type: 'Technology', element: 'Analytical or scientific software' },
    keywords: ['data analysis', 'analytics', 'data set*', 'dataset*', 'forecasting', 'empirical', 'quantitative analysis'],
  },
  {
    name: 'Spreadsheets',
    onet: { type: 'Technology', element: 'Spreadsheet software' },
    keywords: ['excel', 'spreadsheet*'],
  },
  {
    name: 'Databases',
    onet: { type: 'Technology', element: 'Database management system software' },
    keywords: ['sql', 'database*', 'data management'],
  },
  {
    name: 'Programming',
    onet: { type: 'Skill', element: 'Programming' },
    keywords: ['programming', 'python', 'coding', 'software development'],
  },
  {
    name: 'Accounting',
    onet: { type: 'Knowledge', element: 'Economics and Accounting' },
    keywords: ['accounting', 'financial statement*', 'auditing', 'taxation', 'bookkeeping', 'cost accounting'],
  },
  {
    name: 'Finance',
    onet: { type: 'Knowledge', element: 'Economics and Accounting' },
    keywords: ['finance', 'financial', 'investment*', 'valuation', 'capital budgeting', 'interest rate*', 'banking', 'portfolio*'],
  },
  {
    name: 'Marketing',
    onet: { type: 'Knowledge', element: 'Sales and Marketing' },
    keywords: ['marketing', 'consumer behavior', 'advertising', 'branding', 'sales'],
  },
  {
    name: 'Management',
    onet: { type: 'Knowledge', element: 'Administration and Management' },
    keywords: ['management', 'organizational', 'leadership', 'strategic planning', 'business strategy'],
  },
  {
    name: 'Operations',
    onet: { type: 'Skill', element: 'Operations Analysis' },
    keywords: ['operations', 'supply chain', 'logistics', 'process improvement', 'production planning'],
  },
  {
    name: 'Business Law',
    onet: { type: 'Knowledge', element: 'Law and Government' },
    keywords: ['law', 'legal', 'regulation*', 'contract*', 'public policy'],
  },
  {
    name: 'Information Systems',
    onet: { type: 'Knowledge', element: 'Computers and Electronics' },
    keywords: ['information system*', 'information technology', 'digital technolog*'],
  },
  {
    name: 'Critical Thinking',
    onet: { type: 'Skill', element: 'Critical Thinking' },
    keywords: ['critical thinking', 'case analysis', 'case stud*', 'research method*', 'evaluate', 'policy analysis'],
  },
  {
    name: 'Decision Making',
    onet: { type: 'Skill', element: 'Judgment and Decision Making' },
    keywords: ['decision making', 'decision-making', 'game theory', 'risk analysis'],
  },
  {
    name: 'Writing',
    onet: { type: 'Skill', element: 'Writing' },
    keywords: ['writing', 'written', 'research paper*', 'report writing'],
  },
  {
    name: 'Communication',
    onet: { type: 'Skill', element: 'Speaking' },
    keywords: ['presentation*', 'oral communication', 'communication skill*', 'business communication*', 'public speaking'],
  },
]

/**
 * Tools and skills that show up on resumes. Resume import (src/lib/resume/skills.ts) uses these
 * plus SKILL_KEYWORDS above. They're kept apart so course tags don't change: words like "R",
 * "React", and "Excel" ("students excel") would give courses skills they don't teach.
 * Matching is whole-word and ignores case; names with symbols (C++, C#, .NET) work as written.
 */
export const RESUME_SKILL_KEYWORDS: SkillDefinition[] = [
  // Data and analytics
  { name: 'Python', keywords: ['python'] },
  { name: 'pandas', keywords: ['pandas'] },
  { name: 'NumPy', keywords: ['numpy'] },
  { name: 'SQL', keywords: ['sql', 'mysql', 'postgresql', 'sql server', 'sqlite'] },
  { name: 'R', keywords: ['rstudio', 'r programming'], exactCaseKeywords: ['R'] },
  { name: 'SAS', keywords: ['sas'] },
  { name: 'SAS Enterprise Miner', keywords: ['sas enterprise miner', 'enterprise miner'] },
  { name: 'SPSS', keywords: ['spss'] },
  { name: 'Stata', keywords: ['stata'] },
  { name: 'MATLAB', keywords: ['matlab'] },
  { name: 'Excel', keywords: ['excel'] },
  { name: 'VBA', keywords: ['vba', 'visual basic for applications'] },
  { name: 'Power BI', keywords: ['power bi', 'powerbi'] },
  { name: 'DAX', keywords: ['dax'] },
  { name: 'Tableau', keywords: ['tableau'] },
  { name: 'Looker', keywords: ['looker'] },
  { name: 'Alteryx', keywords: ['alteryx'] },
  { name: 'Google Analytics', keywords: ['google analytics'] },
  { name: 'Econometrics', keywords: ['econometric*'] },
  { name: 'Statistical Data Analysis', keywords: ['statistical data analysis', 'statistical analysis'] },
  { name: 'Data Visualization', keywords: ['data visuali*', 'dashboard*'] },
  { name: 'Data Cleaning', keywords: ['data cleaning', 'data cleansing', 'data wrangling'] },
  { name: 'Machine Learning', keywords: ['machine learning', 'scikit-learn'] },
  // Finance and business
  { name: 'Financial Analysis', keywords: ['financial analysis', 'financial statement analysis'] },
  { name: 'Financial Modeling', keywords: ['financial model*', 'discounted cash flow', 'dcf'] },
  { name: 'Budget Management', keywords: ['budget management', 'budgeting', 'budget planning'] },
  { name: 'Bloomberg Terminal', keywords: ['bloomberg terminal', 'bloomberg'] },
  { name: 'QuickBooks', keywords: ['quickbooks'] },
  { name: 'Salesforce', keywords: ['salesforce'] },
  { name: 'Smartsheet', keywords: ['smartsheet'] },
  { name: 'Project Management', keywords: ['project management', 'project manager', 'project planning'] },
  { name: 'Agile', keywords: ['agile', 'scrum'] },
  { name: 'Jira', keywords: ['jira'] },
  { name: 'Workflow Automation', keywords: ['workflow automation', 'automated workflow*', 'process automation', 'power automate', 'zapier'] },
  { name: 'Microsoft PowerPoint', keywords: ['powerpoint'] },
  { name: 'Customer Service', keywords: ['customer service'] },
  // Software and design
  { name: 'JavaScript', keywords: ['javascript'] },
  { name: 'TypeScript', keywords: ['typescript'] },
  { name: 'React', keywords: ['react', 'react.js', 'reactjs'] },
  { name: 'Node.js', keywords: ['node.js', 'nodejs'] },
  { name: 'HTML', keywords: ['html', 'html5'] },
  { name: 'CSS', keywords: ['css', 'css3'] },
  { name: 'Java', keywords: ['java'] },
  { name: 'C++', keywords: ['c++'] },
  { name: 'C#', keywords: ['c#'] },
  { name: '.NET', keywords: ['.net', 'asp.net'] },
  { name: 'Git', keywords: ['git'] },
  { name: 'GitHub', keywords: ['github'] },
  { name: 'AWS', keywords: ['aws', 'amazon web services'] },
  { name: 'Figma', keywords: ['figma'] },
]
