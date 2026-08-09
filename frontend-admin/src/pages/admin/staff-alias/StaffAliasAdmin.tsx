import StaffAliasAdminPublic from './StaffAliasAdmin.public';
import { AdminPage } from '@common/components/PageLayout';
import { gLang } from '@common/language';

const StaffAliasAdmin = () => (
    <AdminPage
        variant="wide"
        title={gLang('staffAlias.title')}
        description={gLang('staffAlias.intro')}
    >
        <StaffAliasAdminPublic />
    </AdminPage>
);

export default StaffAliasAdmin;
