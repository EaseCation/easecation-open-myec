import MainLayoutComponent from './components/MainLayoutComponent';

// 登录、验证等公共页面使用的布局（无路径面包屑）
const MainLayoutWithoutBreadcrumb = () => {
    return <MainLayoutComponent breadcrumbItems={[]} />;
};

export default MainLayoutWithoutBreadcrumb;
