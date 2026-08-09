import MainLayoutComponent from './components/MainLayoutComponent';

// 登录等公共页面使用的布局（不带侧边栏，无路径面包屑）
const MainLayoutWithoutBreadcrumb = () => {
    return <MainLayoutComponent breadcrumbItems={[]} />;
};

export default MainLayoutWithoutBreadcrumb;
