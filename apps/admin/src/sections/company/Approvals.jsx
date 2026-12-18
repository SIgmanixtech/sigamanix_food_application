import React from 'react';
import { Icon, rupees } from '@foodhub/ui';
import { CATERING_RULES } from '@foodhub/data';
import { useAdmin } from '../../store.jsx';
import { CateringList } from '../corp-shared.jsx';

export default function Approvals() {
  const { user, companies } = useAdmin();
  const c = companies.find(x => x.id === user.company);
  return (
    <>
      <div className="notice info"><Icon name="info" size={16} /><span>Meeting food above {rupees(CATERING_RULES.approvalAbove)} waits for your approval before the kitchen sees it. Approved orders are added to {c.name}'s monthly invoice.</span></div>
      <div className="row"><CateringList companyId={c.id} title={`Requests from ${c.name}`} /></div>
    </>
  );
}
