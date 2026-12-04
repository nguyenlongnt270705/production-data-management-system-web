export interface ApiRuleDto {
  id: number;
  httpMethod: string;
  pathPattern: string;
  permissionId: number;
  permissionCode: string;
  locked: boolean;
  description: string | null;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
}

export interface SearchApiRuleFilter {
  httpMethod?: string | null;
  pathPattern?: string | null;
  permissionCode?: string | null;
  locked?: boolean | null;
}

export interface ApiRuleRequest {
  httpMethod: string;
  pathPattern: string;
  permissionId: number;
  description: string | null;
}
