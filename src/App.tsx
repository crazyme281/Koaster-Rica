import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react'
import { IonReactRouter } from '@ionic/react-router'
import { Route, Redirect } from 'react-router-dom'
import Home from './pages/Home'; import Issues from './pages/Issues'
import { About, Guidelines } from './pages/Info'; import Submit from './pages/Submit'
import Login from './pages/Login'; import Dashboard from './pages/Dashboard'
import { ResetPassword, Profile } from './pages/Account'; import Admin from './pages/Admin'
import ManuscriptDetail from './pages/ManuscriptDetail'
import Journals from './pages/Journals'; import Search from './pages/Search'; import JournalFinder from './pages/JournalFinder'
import EditorialProcess from './pages/EditorialProcess'; import { NewsList, NewsDetail } from './pages/News'; import ArticlePage from './pages/ArticlePage'
import {
  JournalHome, AimsPage, IndexingPage, InstructionsPage, ApcPage, StatsPage, NewsPage, HistoryPage, AwardsPage,
  BoardPage, ArticlesPage, SectionsPage, CollectionsPage, CollectionDetailPage, ArchivePage, PoliciesPage,
  MetricsPage, EthicsPage, JournalProcessPage } from './pages/JournalPages'
import { InvoiceList, InvoiceView } from './pages/Invoices'
import { AuthProvider } from './lib/auth'; import Guard from './components/Guard'
setupIonicReact({ mode: 'md' })
export default function App() {
  return (<IonApp><AuthProvider><IonReactRouter><IonRouterOutlet>
    <Route exact path="/" component={Home}/><Route exact path="/issues" component={Issues}/>
    <Route exact path="/about" component={About}/><Route exact path="/guidelines" component={Guidelines}/>
    <Route exact path="/journals" component={Journals}/>
    <Route exact path="/journals/:slug" component={JournalHome}/>
    <Route exact path="/journals/:slug/aims-and-scope" component={AimsPage}/>
    <Route exact path="/journals/:slug/indexing" component={IndexingPage}/>
    <Route exact path="/journals/:slug/instructions-for-authors" component={InstructionsPage}/>
    <Route exact path="/journals/:slug/apc" component={ApcPage}/>
    <Route exact path="/journals/:slug/statistics" component={StatsPage}/>
    <Route exact path="/journals/:slug/news" component={NewsPage}/>
    <Route exact path="/journals/:slug/history" component={HistoryPage}/>
    <Route exact path="/journals/:slug/awards" component={AwardsPage}/>
    <Route exact path="/journals/:slug/editorial-board" component={BoardPage}/>
    <Route exact path="/journals/:slug/articles" component={ArticlesPage}/>
    <Route exact path="/journals/:slug/sections" component={SectionsPage}/>
    <Route exact path="/journals/:slug/collections" component={CollectionsPage}/>
    <Route exact path="/journals/:slug/collections/:cid" component={CollectionDetailPage}/>
    <Route exact path="/journals/:slug/archive" component={ArchivePage}/>
    <Route exact path="/journals/:slug/policies" component={PoliciesPage}/>
    <Route exact path="/journals/:slug/metrics" component={MetricsPage}/>
    <Route exact path="/journals/:slug/ethics" component={EthicsPage}/>
    <Route exact path="/journals/:slug/editorial-process" component={JournalProcessPage}/>
    <Route exact path="/search" render={() => <Search/>}/><Route exact path="/advanced-search" render={() => <Search advanced/>}/>
    <Route exact path="/articles/:id" component={ArticlePage}/>
    <Route exact path="/journal-finder" component={JournalFinder}/><Route exact path="/editorial-process" component={EditorialProcess}/>
    <Route exact path="/news" component={NewsList}/><Route exact path="/news/:id" component={NewsDetail}/>
    <Route exact path="/login" render={() => <Login/>}/><Route exact path="/register" render={() => <Login initial="up"/>}/>
    <Route exact path="/reset-password" component={ResetPassword}/>
    <Route exact path="/submit" render={() => <Guard><Submit/></Guard>}/>
    <Route exact path="/dashboard" render={() => <Guard><Dashboard/></Guard>}/>
    <Route exact path="/manuscripts/:id" render={() => <Guard><ManuscriptDetail/></Guard>}/>
    <Route exact path="/admin" render={() => <Guard roles={['admin']}><Admin/></Guard>}/>
    <Route exact path="/profile" render={() => <Guard><Profile/></Guard>}/>
    <Route exact path="/invoices" render={() => <Guard><InvoiceList/></Guard>}/>
    <Route exact path="/invoices/:id" render={() => <Guard><InvoiceView/></Guard>}/>
    <Redirect to="/"/>
  </IonRouterOutlet></IonReactRouter></AuthProvider></IonApp>)
}
