import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def get_file_lines(filepath, start_line, end_line):
    """Read specific lines from a file (1-indexed, inclusive)."""
    with open(filepath, 'r', encoding='utf-8') as f:
        all_lines = f.readlines()
    return all_lines[start_line - 1 : end_line]

def clean_code_lines(lines, max_lines=None):
    """Remove trailing consecutive empty lines, collapse whitespace and sanitize characters."""
    result = []
    prev_blank = False
    for line in lines:
        stripped = line.strip()
        if not stripped:
            if not prev_blank:
                result.append("")
                prev_blank = True
        else:
            # Replace em-dashes and special quotes that might cause rendering glitches in some Word viewers
            sanitized = line.rstrip("\r\n") \
                            .replace("—", " -- ") \
                            .replace("–", "-") \
                            .replace("“", '"') \
                            .replace("”", '"') \
                            .replace("’", "'") \
                            .replace("‘", "'")
            result.append(sanitized)
            prev_blank = False
    if max_lines and len(result) > max_lines:
        result = result[:max_lines]
    return result

def set_cell_background(cell, hex_color):
    tcPr = cell._element.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{hex_color}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=60, bottom=60, left=100, right=100):
    tcPr = cell._element.get_or_add_tcPr()
    tcMar = parse_xml(f'''
        <w:tcMar {nsdecls("w")}>
            <w:top w:w="{top}" w:type="dxa"/>
            <w:bottom w:w="{bottom}" w:type="dxa"/>
            <w:left w:w="{left}" w:type="dxa"/>
            <w:right w:w="{right}" w:type="dxa"/>
        </w:tcMar>
    ''')
    tcPr.append(tcMar)

def set_table_borders(table, left_color="2563EB", border_color="CBD5E1"):
    tblPr = table._element.xpath('w:tblPr')
    if tblPr:
        borders = parse_xml(f'''
            <w:tblBorders {nsdecls("w")}>
                <w:top w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
                <w:left w:val="single" w:sz="20" w:space="0" w:color="{left_color}"/>
                <w:bottom w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
                <w:right w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
                <w:insideH w:val="none"/>
                <w:insideV w:val="none"/>
            </w:tblBorders>
        ''')
        tblPr[0].append(borders)

def setup_page_layout(doc):
    for s in doc.sections:
        s.top_margin = Inches(0.55)
        s.bottom_margin = Inches(0.55)
        s.left_margin = Inches(0.65)
        s.right_margin = Inches(0.65)

        # Header
        header = s.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hp.paragraph_format.space_after = Pt(2)
        hrun = hp.add_run("CompileX System Implementation  |  Technical Source Code Appendix")
        hrun.font.name = "Segoe UI"
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

        # Footer
        footer = s.footer
        fp = footer.paragraphs[0]
        fp.paragraph_format.space_before = Pt(3)
        
        frun_left = fp.add_run("CompileX Project Report  •  Frontend & Backend Source Code")
        frun_left.font.name = "Segoe UI"
        frun_left.font.size = Pt(8)
        frun_left.font.color.rgb = RGBColor(0x94, 0xA3, 0xB8)
        
        # Spacer tab
        fp.paragraph_format.tab_stops.add_tab_stop(Inches(7.2))
        frun_tab = fp.add_run("\tPage ")
        frun_tab.font.name = "Segoe UI Semibold"
        frun_tab.font.size = Pt(8.5)
        frun_tab.font.color.rgb = RGBColor(0x33, 0x41, 0x55)

        p_fld = parse_xml(r'<w:fldSimple %s w:instr="PAGE"/>' % nsdecls('w'))
        fp._p.append(p_fld)

        frun_mid = fp.add_run(" of ")
        frun_mid.font.name = "Segoe UI"
        frun_mid.font.size = Pt(8.5)
        frun_mid.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

        np_fld = parse_xml(r'<w:fldSimple %s w:instr="NUMPAGES"/>' % nsdecls('w'))
        fp._p.append(np_fld)

def add_section_banner(doc, section_label, title):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.05
    
    r_label = p.add_run(section_label + "\n")
    r_label.font.name = "Segoe UI Semibold"
    r_label.font.size = Pt(9)
    r_label.font.color.rgb = RGBColor(0x25, 0x63, 0xEB)
    
    r_title = p.add_run(title)
    r_title.font.name = "Segoe UI"
    r_title.font.size = Pt(13)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)

def add_code_block(doc, title, filepath, lang, description, code_lines, start_lineno=1, max_font_size=7.6):
    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(3)
    p_title.paragraph_format.space_after = Pt(1)
    p_title.paragraph_format.line_spacing = 1.05
    
    r_title = p_title.add_run(title)
    r_title.font.name = "Segoe UI"
    r_title.font.size = Pt(10)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)

    p_meta = doc.add_paragraph()
    p_meta.paragraph_format.space_before = Pt(0)
    p_meta.paragraph_format.space_after = Pt(1)
    p_meta.paragraph_format.line_spacing = 1.05
    
    run_path = p_meta.add_run(f"FILE: {filepath}")
    run_path.font.name = "Segoe UI Semibold"
    run_path.font.size = Pt(8)
    run_path.font.color.rgb = RGBColor(0x25, 0x63, 0xEB)
    
    run_sep = p_meta.add_run("  |  ")
    run_sep.font.name = "Segoe UI"
    run_sep.font.size = Pt(8)
    run_sep.font.color.rgb = RGBColor(0x94, 0xA3, 0xB8)
    
    run_lang = p_meta.add_run(f"Language: {lang}")
    run_lang.font.name = "Segoe UI"
    run_lang.font.size = Pt(8)
    run_lang.font.color.rgb = RGBColor(0x47, 0x55, 0x69)

    p_desc = doc.add_paragraph()
    p_desc.paragraph_format.space_before = Pt(0)
    p_desc.paragraph_format.space_after = Pt(3)
    p_desc.paragraph_format.line_spacing = 1.05
    run_desc = p_desc.add_run(f"Purpose: {description}")
    run_desc.font.name = "Segoe UI"
    run_desc.font.size = Pt(7.8)
    run_desc.font.italic = True
    run_desc.font.color.rgb = RGBColor(0x47, 0x55, 0x69)

    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Inches(7.2)
    set_cell_background(cell, "F8FAFC")
    set_cell_margins(cell, top=50, bottom=50, left=80, right=80)
    set_table_borders(tbl, left_color="2563EB", border_color="CBD5E1")

    p_code = cell.paragraphs[0]
    p_code.paragraph_format.space_before = Pt(0)
    p_code.paragraph_format.space_after = Pt(0)
    p_code.paragraph_format.line_spacing = 1.0

    for i, line in enumerate(code_lines):
        line_num = start_lineno + i
        r_num = p_code.add_run(f"{line_num:02d} | ")
        r_num.font.name = "Consolas"
        r_num.font.size = Pt(max_font_size)
        r_num.font.color.rgb = RGBColor(0x94, 0xA3, 0xB8)

        clean_line = line.replace('\t', '    ')
        r_text = p_code.add_run(clean_line + ("\n" if i < len(code_lines) - 1 else ""))
        r_text.font.name = "Consolas"
        r_text.font.size = Pt(max_font_size)
        r_text.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

def build_compilex_report_doc():
    doc = docx.Document()
    setup_page_layout(doc)

    # =========================================================================
    # PAGE 1: TITLE & FRONTEND GLOBAL CONTEXT (AppContext.jsx)
    # =========================================================================
    p_header = doc.add_paragraph()
    p_header.paragraph_format.space_before = Pt(0)
    p_header.paragraph_format.space_after = Pt(1)
    r_main_title = p_header.add_run("CompileX — Core System Source Code Specification")
    r_main_title.font.name = "Segoe UI"
    r_main_title.font.size = Pt(15)
    r_main_title.font.bold = True
    r_main_title.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(4)
    r_sub = p_sub.add_run("Technical Appendix for Project Report  |  Full-Stack Code Listing: Frontend & Backend Modules")
    r_sub.font.name = "Segoe UI"
    r_sub.font.size = Pt(8.5)
    r_sub.font.color.rgb = RGBColor(0x25, 0x63, 0xEB)

    # Info table
    info_tbl = doc.add_table(rows=1, cols=3)
    info_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell_a = info_tbl.cell(0, 0)
    cell_b = info_tbl.cell(0, 1)
    cell_c = info_tbl.cell(0, 2)
    set_cell_background(cell_a, "F1F5F9")
    set_cell_background(cell_b, "F1F5F9")
    set_cell_background(cell_c, "F1F5F9")
    set_cell_margins(cell_a, 40, 40, 60, 60)
    set_cell_margins(cell_b, 40, 40, 60, 60)
    set_cell_margins(cell_c, 40, 40, 60, 60)

    cell_a.paragraphs[0].add_run("System: ").bold = True
    cell_a.paragraphs[0].add_run("CompileX Coding IDE\n")
    cell_a.paragraphs[0].add_run("Frontend: ").bold = True
    cell_a.paragraphs[0].add_run("React 18, Vite, Hooks")
    for r in cell_a.paragraphs[0].runs:
        r.font.name = "Segoe UI"
        r.font.size = Pt(7.5)

    cell_b.paragraphs[0].add_run("Backend: ").bold = True
    cell_b.paragraphs[0].add_run("Node.js, Express, Judge0\n")
    cell_b.paragraphs[0].add_run("AI Engine: ").bold = True
    cell_b.paragraphs[0].add_run("Groq LLaMA 3.3 70B")
    for r in cell_b.paragraphs[0].runs:
        r.font.name = "Segoe UI"
        r.font.size = Pt(7.5)

    cell_c.paragraphs[0].add_run("Database: ").bold = True
    cell_c.paragraphs[0].add_run("MongoDB Atlas / Mongoose\n")
    cell_c.paragraphs[0].add_run("Structure: ").bold = True
    cell_c.paragraphs[0].add_run("Frontend (pp. 1-5) | Backend (pp. 6-9)")
    for r in cell_c.paragraphs[0].runs:
        r.font.name = "Segoe UI"
        r.font.size = Pt(7.5)

    app_lines = clean_code_lines(get_file_lines("frontend/src/context/AppContext.jsx", 1, 48), max_lines=36)
    add_code_block(
        doc,
        title="1.1 Global Application Context & State Provider",
        filepath="frontend/src/context/AppContext.jsx",
        lang="JavaScript / React (Context API, Hooks)",
        description="Centralizes user session state, Axios HTTP base configuration, network connectivity detection (offline banner), global toast notifications, and authentication dialog triggers.",
        code_lines=app_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 2: FRONTEND AUTH HOOK & OAUTH (useAuth.js)
    # =========================================================================
    add_section_banner(doc, "SECTION 1: FRONTEND CLIENT IMPLEMENTATION", "1.2 Authentication Architecture & Multi-Provider OAuth Flow")

    auth_hook_lines = clean_code_lines(get_file_lines("frontend/src/hooks/useAuth.js", 1, 62), max_lines=46)
    add_code_block(
        doc,
        title="Firebase Auth & Multi-Provider OAuth Pipeline",
        filepath="frontend/src/hooks/useAuth.js",
        lang="JavaScript / React (Firebase SDK v10, REST APIs)",
        description="Coordinates federated sign-in flows, queries GitHub API for primary verified emails behind private proxies, and invokes Google People API to handle phone-authenticated Google accounts.",
        code_lines=auth_hook_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 3: FRONTEND WORKSPACE & EDITOR CONTROLLER (Solve.jsx - Part 1)
    # =========================================================================
    add_section_banner(doc, "SECTION 1: FRONTEND CLIENT IMPLEMENTATION", "1.3 Interactive Code Workspace & Problem Solver Controller")

    solve_lines_p1 = clean_code_lines(get_file_lines("frontend/src/pages/Solve.jsx", 19, 75), max_lines=46)
    add_code_block(
        doc,
        title="Monaco Code Editor State & Execution Workspace Controller",
        filepath="frontend/src/pages/Solve.jsx",
        lang="JavaScript / React (TanStack React Query, Monaco Editor)",
        description="Manages code editing state across 5 languages (C++, Python, Java, C, JavaScript), parses example test cases into reactive input variables, and handles resizable split pane layouts.",
        code_lines=solve_lines_p1,
        start_lineno=19,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 4: FRONTEND TEST RUNNER, SUBMISSIONS & AI CHAT (Solve.jsx - Part 2)
    # =========================================================================
    add_section_banner(doc, "SECTION 1: FRONTEND CLIENT IMPLEMENTATION", "1.4 Code Execution Runner, Submission Engine & AI Tutor Integration")

    solve_lines_p2 = clean_code_lines(get_file_lines("frontend/src/pages/Solve.jsx", 94, 156), max_lines=46)
    add_code_block(
        doc,
        title="Execution Runner, Submission Evaluator & Contextual AI Bridge",
        filepath="frontend/src/pages/Solve.jsx",
        lang="JavaScript / React (Axios, Async/Await)",
        description="Handles runCode test verification, dispatches formal judge submissions to backend API, invalidates profile cache on Accepted verdict, and interfaces with the Groq AI hint assistant.",
        code_lines=solve_lines_p2,
        start_lineno=94,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 5: FRONTEND MOCK INTERVIEW & WEAKNESS RADAR
    # =========================================================================
    add_section_banner(doc, "SECTION 1: FRONTEND CLIENT IMPLEMENTATION", "1.5 AI Mock Interview Simulator & DSA Weakness Radar")

    mock_lines = clean_code_lines(get_file_lines("frontend/src/components/MockInterview.jsx", 14, 45), max_lines=24)
    add_code_block(
        doc,
        title="Component 1: FAANG Mock Interview Simulator & Timer",
        filepath="frontend/src/components/MockInterview.jsx",
        lang="JavaScript / React (Component Architecture, Timers)",
        description="Simulates timed technical coding assessments by filtering curated questions from top tech companies (Google, Amazon, Meta) and enforcing real-time countdown deadlines.",
        code_lines=mock_lines,
        start_lineno=14,
        max_font_size=7.5
    )

    radar_lines = clean_code_lines(get_file_lines("frontend/src/components/WeaknessRadar.jsx", 1, 35), max_lines=22)
    add_code_block(
        doc,
        title="Component 2: Mathematical Polar Coordinate DSA Weakness Radar",
        filepath="frontend/src/components/WeaknessRadar.jsx",
        lang="JavaScript / React (SVG Vector Mathematics)",
        description="Calculates trigonometric polar coordinate vertices (x = r*cos(θ), y = r*sin(θ)) to dynamically plot user algorithm proficiency and topic weaknesses on a multi-level SVG radar grid.",
        code_lines=radar_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 6: BACKEND SERVER ENTRYPOINT (server.js)
    # =========================================================================
    add_section_banner(doc, "SECTION 2: BACKEND ARCHITECTURE & DATA LAYER", "2.1 Backend Server Entry Point & Middleware Pipeline")

    server_lines = clean_code_lines(get_file_lines("backend/src/server.js", 1, 55), max_lines=46)
    add_code_block(
        doc,
        title="Express HTTP Server Bootstrap & Network Configuration",
        filepath="backend/src/server.js",
        lang="JavaScript (ES6 Modules, Express.js)",
        description="Bootstraps Express HTTP server, configures CORS origins, registers cookie parsers, and resolves Windows local DNS proxy issues for MongoDB Atlas SRV discovery.",
        code_lines=server_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 7: BACKEND AUTH MIDDLEWARE & PROBLEM MODEL
    # =========================================================================
    add_section_banner(doc, "SECTION 2: BACKEND ARCHITECTURE & DATA LAYER", "2.2 Security Middleware & Problem Definition Model")

    auth_lines = clean_code_lines(get_file_lines("backend/src/middleware/auth.js", 1, 25), max_lines=20)
    add_code_block(
        doc,
        title="Component 1: JWT Authentication & Role Authorization Middleware",
        filepath="backend/src/middleware/auth.js",
        lang="JavaScript (Express Middleware, jsonwebtoken)",
        description="Intercepts protected routes, extracts bearer token from authorization header, verifies JWT integrity, and enforces administrator role privileges.",
        code_lines=auth_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    prob_lines = clean_code_lines(get_file_lines("backend/src/models/Problem.js", 1, 28), max_lines=20)
    add_code_block(
        doc,
        title="Component 2: Problem Specification & Code Wrapper Schemas",
        filepath="backend/src/models/Problem.js",
        lang="JavaScript (Mongoose Schema, MongoDB)",
        description="Defines data structures for coding problems including example test cases, hidden evaluation test cases, starter code boilerplates, and execution wrappers across 5 languages.",
        code_lines=prob_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 8: BACKEND USER SCHEMA & SUBMISSION MODEL
    # =========================================================================
    add_section_banner(doc, "SECTION 2: BACKEND ARCHITECTURE & DATA LAYER", "2.3 User Account Progression & Code Submission Schemas")

    user_lines = clean_code_lines(get_file_lines("backend/src/models/User.js", 1, 37), max_lines=23)
    add_code_block(
        doc,
        title="Component 1: User Account & Gamification Progression Model",
        filepath="backend/src/models/User.js",
        lang="JavaScript (Mongoose Schema, MongoDB)",
        description="Tracks user authentication, OAuth identity links (Google/GitHub), email verification tokens, rating tiers, daily problem streaks, solved catalog IDs, and language preferences.",
        code_lines=user_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    sub_lines = clean_code_lines(get_file_lines("backend/src/models/Submission.js", 1, 17), max_lines=16)
    add_code_block(
        doc,
        title="Component 2: Code Submission Verdict & Performance Schema",
        filepath="backend/src/models/Submission.js",
        lang="JavaScript (Mongoose Schema, MongoDB)",
        description="Records user code submissions, compiler outputs, execution time, memory usage, and Judge0 evaluation verdicts (Accepted, Wrong Answer, TLE, Runtime Error).",
        code_lines=sub_lines,
        start_lineno=1,
        max_font_size=7.5
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 9: JUDGE0 COMPILATION ENGINE & GROQ AI SERVICE
    # =========================================================================
    add_section_banner(doc, "SECTION 2: BACKEND ARCHITECTURE & DATA LAYER", "2.4 Remote Code Execution & Groq AI Tutoring Service")

    sub_route_lines = clean_code_lines(get_file_lines("backend/src/routes/submissions.js", 10, 36), max_lines=22)
    add_code_block(
        doc,
        title="Component 1: Judge0 Compiler Dispatcher & Batch Runner",
        filepath="backend/src/routes/submissions.js",
        lang="JavaScript (Node.js, Express Router, Judge0 REST API)",
        description="Binds programming language runtimes to Judge0 compiler IDs, wraps user source code with automated testing harness, and creates batched sandbox jobs.",
        code_lines=sub_route_lines,
        start_lineno=10,
        max_font_size=7.5
    )

    ai_lines = clean_code_lines(get_file_lines("backend/src/routes/ai.js", 10, 40), max_lines=22)
    add_code_block(
        doc,
        title="Component 2: Socratic AI Tutoring Assistant (Groq Cloud API)",
        filepath="backend/src/routes/ai.js",
        lang="JavaScript (Groq Cloud API, LLaMA 3.3 70B)",
        description="Implements Socratic learning prompts with LLaMA 3.3 70B to supply structured hints, time/space complexity advice, and debugging assistance without spoiling final answers.",
        code_lines=ai_lines,
        start_lineno=10,
        max_font_size=7.5
    )

    output_path = r"c:\Projects\compilex\CompileX_Source_Code_Report.docx"
    doc.save(output_path)
    print(f"Document successfully generated and saved to {output_path}")

if __name__ == "__main__":
    build_compilex_report_doc()
