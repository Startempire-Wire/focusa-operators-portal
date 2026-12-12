import type{BusinessInsightGroup}from'./business-insights';
import type{BoardOrder,BoardInsightPriority}from'../../../../shared/portal-board-order.mjs';
import type{RoutineCatalogDetails}from'../../../../shared/business-widgets.mjs';
/** Display and layout contracts only. No role, account or provider selection. */
export type WidgetConfig={title?:string;showMetric?:boolean;collapsed?:boolean;period?:string;limit?:number;mobileLimit?:number};
export type WidgetLayout={id:string;typeId:string;x:number;y:number;w:number;h:number;config:WidgetConfig};
export type WidgetMetric={label:string;value:string|number|null;qualifier:string;format?:string;currency?:string|null};
export type WidgetAgent={label:string;status:string;summary:string;updatedAt:string|null;nextAction:string|null;feedbackVerified?:boolean;qualifier?:string};
export type WidgetAction={id:string;label:string;available:boolean;reason?:string;href?:string;effect?:string};
export type WidgetEvidence={label:string;href?:string;observedAt?:string|null;kind?:string;reference?:string};
export type WidgetView=WidgetLayout&{insightGroup?:BusinessInsightGroup;insightOrigins?:string[];businessInsights?:BoardInsightPriority;routineDetails?:RoutineCatalogDetails|null;title:string;sourceStatus:string;sourceMessage?:string;sourceDate?:string|null;metric:WidgetMetric;agent:WidgetAgent;observedAt:string|null;verifiedAt:string|null;evidence?:readonly WidgetEvidence[];actions?:readonly WidgetAction[]};
export type WidgetCatalogEntry={typeId:string;available:boolean;canAdd:boolean;sourceStatus:string;message:string;checkedAt:string|null;connectionHref:string};
export type BoardSnapshot={order?:BoardOrder;displayOrder?:string[];canChooseOrderMode?:boolean;installationId?:string;saveScope?:string;actorScope?:string;history?:{revision:number;publishedAt:string;kind:string}[];revision:number;widgets:WidgetView[];catalog?:WidgetCatalogEntry[];canEditLayout:boolean;editableWidgetIds?:string[];eventCursor?:number;appliedRevision?:number;duplicate?:boolean};
export type SaveWidgetLayout=(widgets:WidgetLayout[],expectedRevision:number,requestId:string)=>Promise<BoardSnapshot>;

export type SaveBoardOrder=(order:BoardOrder,expectedRevision:number,requestId:string)=>Promise<BoardSnapshot>;
