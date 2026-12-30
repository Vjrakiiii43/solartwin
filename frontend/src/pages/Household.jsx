import { useHousehold } from '../components/Layout'
import HouseholdForm from '../components/HouseholdForm'
import { Card, NoProfile, PageHeader } from '../components/ui'

export default function Household() {
  const { household, reload } = useHousehold()
  if (!household) return <NoProfile />
  return (
    <>
      <PageHeader title="My Household" subtitle="These values feed every calculation in SolarTwin. Edit and save to update all modules." />
      <Card>
        <HouseholdForm key={household.updated_at} initial={household} exists onSaved={reload} submitLabel="Save changes" />
      </Card>
    </>
  )
}
