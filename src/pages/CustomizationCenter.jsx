import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SlidersHorizontal, Type, PlusCircle, Gauge, FileBarChart, Filter, LayoutDashboard } from "lucide-react";
import LabelOverridesTab from "@/components/customization/LabelOverridesTab";
import CustomFieldsTab from "@/components/customization/CustomFieldsTab";
import CustomKpisTab from "@/components/customization/CustomKpisTab";
import CustomFiltersTab from "@/components/customization/CustomFiltersTab";
import CustomReportsTab from "@/components/customization/CustomReportsTab";
import CustomDashboardsTab from "@/components/customization/CustomDashboardsTab";

export default function CustomizationCenter() {
  const [tab, setTab] = useState("labels");

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-blue-400" />
            Centro de Personalização
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            Configure o sistema sem código: renomeie menus e botões, crie campos, KPIs, filtros, relatórios e dashboards personalizados.
          </p>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap h-auto bg-white/10 border border-white/10">
            <TabsTrigger value="labels" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <Type className="w-4 h-4" />Textos & Menus
            </TabsTrigger>
            <TabsTrigger value="fields" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <PlusCircle className="w-4 h-4" />Campos
            </TabsTrigger>
            <TabsTrigger value="kpis" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <Gauge className="w-4 h-4" />KPIs
            </TabsTrigger>
            <TabsTrigger value="filters" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <Filter className="w-4 h-4" />Filtros
            </TabsTrigger>
            <TabsTrigger value="reports" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <FileBarChart className="w-4 h-4" />Relatórios
            </TabsTrigger>
            <TabsTrigger value="dashboards" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300 gap-2">
              <LayoutDashboard className="w-4 h-4" />Dashboards
            </TabsTrigger>
          </TabsList>

          <TabsContent value="labels"><LabelOverridesTab /></TabsContent>
          <TabsContent value="fields"><CustomFieldsTab /></TabsContent>
          <TabsContent value="kpis"><CustomKpisTab /></TabsContent>
          <TabsContent value="filters"><CustomFiltersTab /></TabsContent>
          <TabsContent value="reports"><CustomReportsTab /></TabsContent>
          <TabsContent value="dashboards"><CustomDashboardsTab /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
}