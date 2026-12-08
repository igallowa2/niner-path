import type { CampusEventItem, EventsResponse } from '../../shared/events'

/** A made-up campus event for tests. Times are Charlotte time in December (UTC-5). */
export function testEvent(id: string, title: string, extra: Partial<CampusEventItem> = {}): CampusEventItem {
  return {
    id,
    source: 'engage',
    title,
    description: '',
    location: 'Student Union',
    startsOn: '2026-12-10T18:00:00-05:00',
    endsOn: '2026-12-10T19:00:00-05:00',
    allDay: false,
    hostName: '',
    hostId: '',
    theme: '',
    categories: [],
    perks: [],
    imageUrl: '',
    engageUrl: extra.source === 'campus' ? '' : `https://ninerengage.charlotte.edu/event/${id}`,
    campusUrl: extra.source === 'campus' ? `https://campusevents.charlotte.edu/event/${id}` : '',
    rsvpCount: null,
    experience: 'inperson',
    streamUrl: '',
    ...extra,
  }
}

/** Events around "today" = Tuesday, December 8, 2026. */
export const TEST_EVENTS: CampusEventItem[] = [
  testEvent('campus-exams', 'Final Examinations', { source: 'campus', startsOn: '2026-12-09T00:00:00-05:00', endsOn: '2026-12-10T00:00:00-05:00', allDay: true, categories: ['Academic Dates'] }),
  testEvent('campus-yoga', 'Sunset Yoga', { source: 'campus', startsOn: '2026-12-09T18:00:00-05:00', endsOn: '2026-12-09T19:00:00-05:00', theme: 'Recreation & Fitness', categories: ['Sports & Fitness'], perks: ['Free'], hostName: 'University Recreation' }),
  testEvent('campus-fair', 'Charlotte Finance Career Fair', { source: 'campus', startsOn: '2026-12-11T10:00:00-05:00', endsOn: '2026-12-11T14:00:00-05:00', theme: 'Professional Development', categories: ['Career & Professional'], hostName: 'University Career Center' }),
  testEvent('engage-boa', 'Bank of America analyst info session', { startsOn: '2026-12-14T17:00:00-05:00', endsOn: '2026-12-14T18:00:00-05:00', hostName: 'Finance and Investment Club', hostId: '900', theme: 'Business', categories: ['Info Sessions'], perks: ['Free Food'] }),
  testEvent('engage-econ', 'Economics Club market roundtable', { startsOn: '2026-12-17T18:00:00-05:00', endsOn: '2026-12-17T19:00:00-05:00', hostName: 'Economics Club', hostId: '555', theme: 'Business', categories: ['Club Meetings'] }),
  testEvent('engage-virtual', 'Online Resume Workshop', { startsOn: '2026-12-22T12:00:00-05:00', endsOn: '2026-12-22T13:00:00-05:00', experience: 'virtual', streamUrl: 'https://zoom.example/j/1', location: '', categories: ['Career & Professional', 'Learning & Lectures'] }),
  testEvent('engage-past', 'Last Week Mixer', { startsOn: '2026-12-01T18:00:00-05:00', endsOn: '2026-12-01T19:00:00-05:00', categories: ['Social'] }),
]

export const TEST_EVENTS_REPLY: EventsResponse = { events: TEST_EVENTS, sources: { engage: 'ok', campus: 'ok' } }
