# WPJS Constitution Assembler

This is a read-only JavaScript single-page application. It reads the repository directly from GitHub and assembles a timestamped Markdown file with a rendered preview and print-to-PDF option. It does not require a local clone.

## Run it

Open `index.html` in a modern browser after the app and source repository are publicly readable. The app lists **Current working draft** and any numbered versions supported by its tag lookup. It uses GitHub's public read APIs and needs no token, build step, or external CDN. The only exception is the comment form, which loads Cloudflare Turnstile when it is first opened (see **Member comments** below). The single HTML file bundles Marked 18.0.13 for Markdown rendering and DOMPurify 3.4.17 to sanitize rendered HTML; see `THIRD-PARTY-LICENSES.md` for their licenses.

## Preview, Markdown download, and PDF

After assembling, use the **Preview** and **Raw Markdown** tabs to switch between the rendered Constitution and the exact Markdown source. **Download .md** saves the source file. **Print to PDF** opens the browser print dialog; choose **Save as PDF** there. The print layout contains only the rendered Constitution and its assembled timestamp and source details.

The Markdown renderer and HTML sanitizer are pinned and bundled inside `index.html`, so the app remains a single-file download and does not load either library from a CDN.

The rendered Preview groups content into expandable Topic sections. The Markdown download remains complete, and PDF printing includes every Topic whether its Preview section is expanded or collapsed.

## Constitutional Rationale

In every version, a Topic whose index links to a document in [rationale/](../rationale/README.md), under `## Constitutional Rationale`, gets a **Rationale** button at the top of its Preview section. It opens the document, formatted, with its images. The document stands alone, so its links are shown as plain text. A Topic links to one Rationale document at most, and several Topics may share one. Rationale is read from the same commit as the Clauses, so every version shows the Rationale its Topics linked to when it was recorded. The Rationale is not part of the Constitution, so the Markdown download and the printout never include it, and it takes no comments. A broken Rationale link or image stops the build with an explanation, like a broken Clause link.

### The Constitutional Rationale document

The **Document** choice next to **Version** selects what **Assemble** builds: the **Constitution** (the default) or the **Constitutional Rationale**. The Constitution is read from the chosen version's commit. There is one Rationale, so **Version** is hidden when the Rationale is chosen and it is always read from the latest `main` commit. **Preview**, **Raw Markdown**, **Download .md** and **Print to PDF** work the same way for either. The Rationale document is a starting point for reviewing the Constitution. It contains a title, a note that it explains the Constitution and is not part of it, its source, and a table of contents listing each chapter heading (*Chapter N: title*) against the Topic it covers, in MRI order. Chapter 1 is the project's [Design Principles](../design-principles.md); each Rationale document follows once, as *Chapter N: its own title*, in the order its first Topic appears in the MRI. A closing chapter, *Topics without a Rationale*, always ends the document: it lists the Topics whose reasoning has not yet been written up, or says that every Topic has a Rationale. Nothing in it is a link, and its images are embedded in the Markdown as data URIs, so the downloaded file needs nothing else (GitHub's own Markdown viewer does not show embedded images; most others do). Its Preview has no Comment or Rationale buttons and loads no comments. Downloads are named `WPJS-rationale-<date>.md`.

## Member comments

In the Preview, every Clause heading has a **Comment** button. It opens a form with an optional name, an optional email address or mobile number, the comment (up to 4,000 characters) and a Cloudflare Turnstile spam check. The contact is never published: it is shown only to moderators, so they can tell the member why a comment was not published. **Send comment** posts the comment, with the Clause's key and Label and the ref and commit the Builder assembled from, to the [comments Worker](../comments-worker/README.md). The Worker files it for moderation, and approved comments are published by the [comments publisher](../comments-publisher/README.md). The Markdown download and the printout never include the buttons.

The form links to the [moderation policy](moderation-policy.html), a standalone page in this folder that sets out what is always published and the only reasons a comment is not. Deploy it alongside `index.html`.

Next to **Comment**, two counters appear when they are above 0:

- **x pending** counts the comments sent from this page that are awaiting moderation, and lists them. They are kept only in the page's memory: reloading or assembling again clears them, and the sent confirmation says so. The comments themselves are already filed; only the reminder is lost.
- **x approved** counts the published comments on the Clause. After assembling, the Builder lists the `clause-discussion` issues in one GitHub call per 100 discussions and matches them to Clauses by key; opening the counter reads that discussion's comments and shows each name, date, version and text in the Builder. Moderator replies are counted with them and shown in their own colour, under the moderator's name, with Markdown formatting cleaned like the Constitution text. Comments belong to the Clause key, so they are shown whichever version is assembled. If the list cannot be read, the Constitution is still shown and the status says so.

Moderators reply by commenting on a Clause's discussion issue on GitHub. The Builder accepts only two kinds of comment there: a member's comment posted by the publisher (`publish-constitution-comment[bot]`), and a reply by someone listed in [moderators.md](moderators.md) on the day it was written. Anything else shows an explanation in place of that Clause's comments. The list is read from `main`, so adding or retiring a moderator is a pull request.

Comments can be sent only from an origin the Worker and the Turnstile widget allow: `https://rob.co.za` and, for local testing, `http://localhost`. Opened as a local file, the form says so and does not send. To test locally, serve this folder from IIS as the application `constitution` under the Default Web Site and open `http://localhost/constitution/`.

## Working assembly

**Current working draft** reads the latest `main` commit and follows the Topic snapshot links in the [Master Record Index](../register/master-record-index.md), in index order. All reads are pinned to that commit. The output includes its SHA, the build timestamp and a source-path comment for each Clause. A missing Topic snapshot, missing Clause or duplicate Clause ID stops the build with an explanation.

## Numbered versions

The [Constitution Versioning Workflow](../versioning.md) defines numbered snapshots, version records and annotated tags such as `constitution-v1`. The app’s existing tag lookup and numbered-version validation predate that workflow. Align those functions when implementing numbered-version support under the approved workflow.

The [current status record](../versions/current-status.md) tracks version and adoption status.
