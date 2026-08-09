import publicLibrary from './ticket_template_library_v3_full.public.json';

type TicketTemplateLibrarySource = {
    meta?: Record<string, unknown>;
    templates?: Record<string, unknown>[];
};

const privateModules = import.meta.glob<{ default: TicketTemplateLibrarySource }>(
    './ticket_template_library_v3_full.private.json',
    { eager: true }
);
const privateLibrary = Object.values(privateModules)[0]?.default;

export default privateLibrary ?? (publicLibrary as TicketTemplateLibrarySource);
