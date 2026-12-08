import { describe, expect, it } from 'vitest'
import { findResumeSkills, reviewResumeSkills } from './skills'

describe('findResumeSkills', () => {
  it('finds tools and skills on a resume, ignoring case', () => {
    const text = `TECHNICAL SKILLS: python (pandas), sql, Power BI with DAX, tableau, excel and VBA, SAS Enterprise Miner.
      Built financial models and a DCF for a stock pitch.`
    const found = findResumeSkills(text)
    expect(found).toEqual(expect.arrayContaining([
      'Python', 'pandas', 'SQL', 'Power BI', 'DAX', 'Tableau', 'Excel', 'VBA', 'SAS', 'SAS Enterprise Miner', 'Financial Modeling',
    ]))
  })

  it('handles names with symbols: C++, C#, .NET, Power BI', () => {
    expect(findResumeSkills('Languages: C++, C#, .NET; reporting in PowerBI.')).toEqual(expect.arrayContaining(['C++', 'C#', '.NET', 'Power BI']))
    expect(findResumeSkills('Wrote C code and some C+ notes.')).not.toContain('C++')
  })

  it('matches whole words only', () => {
    const found = findResumeSkills('Used JavaScript and GitHub. Excellent at teamwork. Reacted quickly.')
    expect(found).toContain('JavaScript')
    expect(found).toContain('GitHub')
    expect(found).not.toContain('Java') // only part of "JavaScript"
    expect(found).not.toContain('Git') // only part of "GitHub"
    expect(found).not.toContain('Excel') // "Excellent"
    expect(found).not.toContain('React') // "Reacted"
  })

  it('finds R only as a capital letter on its own', () => {
    expect(findResumeSkills('Analysis in R and Python.')).toContain('R')
    expect(findResumeSkills('Sam R. Rivera led R&D projects.')).not.toContain('R')
    expect(findResumeSkills('we r here')).not.toContain('R')
  })

  it('lists each skill once', () => {
    const found = findResumeSkills('SQL, sql, MySQL, PostgreSQL')
    expect(found.filter((s) => s.toLowerCase() === 'sql')).toHaveLength(1)
  })

  it('also uses the course skill keywords', () => {
    expect(findResumeSkills('Ran regression analysis and gave presentations.')).toEqual(expect.arrayContaining(['Statistics', 'Communication']))
  })
})

describe('reviewResumeSkills', () => {
  it('marks skills the student already has, ignoring case', () => {
    expect(reviewResumeSkills(['Python', 'SQL', 'Tableau'], ['sql', 'Excel'])).toEqual([
      { name: 'Python', alreadyAdded: false },
      { name: 'SQL', alreadyAdded: true },
      { name: 'Tableau', alreadyAdded: false },
    ])
  })
})
