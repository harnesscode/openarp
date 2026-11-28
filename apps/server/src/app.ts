import { Application } from '@openarp/server';
import { getConfig } from './config';

// Core plugins
import AuthPlugin from '@openarp/plugin-auth';
import AIPlugin from '@openarp/plugin-ai';
import CollectionManagerPlugin from '@openarp/plugin-collection-manager';
import UsersPlugin from '@openarp/plugin-users';
import AclPlugin from '@openarp/plugin-acl';
import UiSchemaStoragePlugin from '@openarp/plugin-ui-schema-storage';
import FileManagerPlugin from '@openarp/plugin-file-manager';
import SystemSettingsPlugin from '@openarp/plugin-system-settings';
import LocalizationPlugin from '@openarp/plugin-localization';
import NotificationPlugin from '@openarp/plugin-notification';
import WorkflowPlugin from '@openarp/plugin-workflow';

// Advanced plugins
import DataVisualizationPlugin from '@openarp/plugin-data-visualization';
import ImportExportPlugin from '@openarp/plugin-import-export';
import BackupRestorePlugin from '@openarp/plugin-backup-restore';
import AuditLogPlugin from '@openarp/plugin-audit-log';
import ApiDocPlugin from '@openarp/plugin-api-doc';
import ThemeEditorPlugin from '@openarp/plugin-theme-editor';
import AppsPlugin from '@openarp/plugin-apps';
import PiPlugin from '@openarp/plugin-pi';

export async function createApp(): Promise<Application> {
  const config = getConfig();

  const app = new Application({
    database: config.database,
    port: config.server.port,
    cors: config.server.cors,
  });

  app.config = config;

  const edition = config.edition;

  // 1. Community Edition (CE) Baseline Plugins: Lightweight, single-user admin, blueprint & semantic AI
  const cePlugins: Array<{ cls: any; name: string; dependencies?: string[] }> = [
    { cls: CollectionManagerPlugin, name: 'collection-manager' },
    { cls: UsersPlugin, name: 'users', dependencies: ['collection-manager'] },
    { cls: AuthPlugin, name: 'auth', dependencies: ['users'] },
    { cls: AIPlugin, name: 'ai' },
    { cls: UiSchemaStoragePlugin, name: 'ui-schema-storage', dependencies: ['collection-manager'] },
    { cls: FileManagerPlugin, name: 'file-manager', dependencies: ['collection-manager'] },
    { cls: SystemSettingsPlugin, name: 'system-settings', dependencies: ['collection-manager'] },
    { cls: LocalizationPlugin, name: 'localization', dependencies: ['collection-manager'] },
    { cls: ThemeEditorPlugin, name: 'theme-editor', dependencies: ['system-settings'] },
  ];

  // 2. Enterprise Edition (EE) Extensions: Multi-user ACL, Audit logs, Workflow approvals, Connectors
  const eePlugins: Array<{ cls: any; name: string; dependencies?: string[] }> = [
    { cls: AclPlugin, name: 'acl', dependencies: ['collection-manager', 'users'] },
    { cls: NotificationPlugin, name: 'notification', dependencies: ['collection-manager', 'users'] },
    { cls: WorkflowPlugin, name: 'workflow', dependencies: ['collection-manager'] },
    { cls: AuditLogPlugin, name: 'audit-log', dependencies: ['collection-manager', 'users'] },
    { cls: DataVisualizationPlugin, name: 'data-visualization', dependencies: ['collection-manager'] },
    { cls: ImportExportPlugin, name: 'import-export', dependencies: ['collection-manager'] },
    { cls: BackupRestorePlugin, name: 'backup-restore', dependencies: ['collection-manager'] },
    { cls: ApiDocPlugin, name: 'api-doc' },
    { cls: PiPlugin, name: 'pi' },
    { cls: AppsPlugin, name: 'apps', dependencies: ['collection-manager', 'users', 'acl', 'pi'] },
  ];

  // Assemble plugin bundle according to target edition
  const activePlugins = edition === 'ce'
    ? cePlugins
    : [...cePlugins, ...eePlugins];

  for (const { cls, name, dependencies } of activePlugins) {
    app.registerPlugin(cls, { name, dependencies });
  }

  // Register health check and edition metadata routes before loading plugins
  app.use(async (ctx: any, next: any) => {
    if (ctx.path === '/api/health' && ctx.method === 'GET') {
      ctx.body = {
        status: 'ok',
        version: '0.1.0',
        edition,
        uptime: Math.floor(process.uptime()),
      };
      return;
    }
    if (ctx.path === '/api/edition' && ctx.method === 'GET') {
      ctx.body = {
        edition,
        name: edition === 'ce' ? 'OpenARP Community Edition (开源社区版)' : edition === 'ee' ? 'OpenARP Enterprise Edition (商业企业版)' : 'OpenARP Cloud SaaS Edition (云端多租户版)',
        features: {
          singleUserMode: edition === 'ce',
          multiUser: edition !== 'ce',
          aclPolicy: edition !== 'ce',
          auditLogs: edition !== 'ce',
          externalDataConnectors: edition !== 'ce',
          multiTenancy: edition === 'saas',
        },
      };
      return;
    }
    if (ctx.path.startsWith('/api/ee/')) {
      if (edition === 'ce') {
        ctx.status = 403;
        ctx.body = {
          error: 'Enterprise Feature Required',
          message: 'This capability requires OpenARP Enterprise Edition (EE). Switch or upgrade to unlock SAP/Yonyou connectors, multi-tenant governance, and marketplace packages.',
        };
        return;
      }

      // EE API Handlers (dynamic import by name so CE builds without ee/ present)
      const importEe = (pkg: string): Promise<any> => import(pkg);

      if (ctx.path === '/api/ee/sources' && ctx.method === 'GET') {
        try {
          const { ExternalDataConnector } = await importEe('@openarp-ee/connectors');
          const connector = new ExternalDataConnector();
          const sources = connector.listSources().map((s: any) => ({
            id: s.id,
            name: s.name,
            description: s.description,
            type: s.type,
            endpoint: s.endpoint,
            refreshIntervalSeconds: s.refreshIntervalSeconds,
            status: s.status ?? (s.endpoint ? 'configured' : 'unconfigured'),
          }));
          ctx.body = { data: sources };
        } catch (e: any) {
          ctx.status = 500;
          ctx.body = { error: e.message };
        }
        return;
      }

      if (ctx.path === '/api/ee/marketplace' && ctx.method === 'GET') {
        try {
          const { BlueprintMarketplace } = await importEe('@openarp-ee/marketplace');
          const marketplace = new BlueprintMarketplace();
          ctx.body = { data: marketplace.listPackages() };
        } catch (e: any) {
          ctx.status = 500;
          ctx.body = { error: e.message };
        }
        return;
      }

      if (ctx.path === '/api/ee/security/org' && ctx.method === 'GET') {
        try {
          const { EnterpriseSecurityManager } = await importEe('@openarp-ee/security');
          const sec = new EnterpriseSecurityManager();
          ctx.body = { data: sec.getOrganizationHierarchy() };
        } catch (e: any) {
          ctx.status = 500;
          ctx.body = { error: e.message };
        }
        return;
      }

      if (ctx.path === '/api/ee/governance/status' && ctx.method === 'GET') {
        try {
          const { TenantAgentGovernanceManager } = await importEe('@openarp-ee/governance');
          const gov = new TenantAgentGovernanceManager();
          ctx.body = {
            data: {
              ...gov.getTenantPolicy('default'),
              usage: gov.getUsageStats('default'),
              quotaStatus: gov.checkQuotaWithGracefulDowngrade('default', {}),
            },
          };
        } catch (e: any) {
          ctx.status = 500;
          ctx.body = { error: e.message };
        }
        return;
      }
    }

    await next();
  });

  return app;
}
// Final clean reload: Shadow routing fixed

