"""Browser test: a teacher publishes, a student learns, the teacher grades.

Usage: python e2e/flow.py URL api|demo
"""
import re
import sys

from playwright.sync_api import expect, sync_playwright

URL, MODE = sys.argv[1], sys.argv[2]
errors = []


def new_page(browser):
    page = browser.new_context(accept_downloads=True).new_page()
    page.set_default_timeout(10000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text) if 'Content Security Policy' in m.text else None)
    # 503 is the assistant saying that no OpenAI key is set
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 500 and r.status != 503 else None)
    return page


def sign_in(page, who):
    page.goto(f'{URL}login.html')
    page.fill('[name=email]', f'{who}@demo.unimaster')
    page.fill('[name=password]', 'demo-password')
    page.click('#auth [type=submit]')
    page.wait_for_url('**/index.html')
    page.wait_for_selector('#stats .counter')


with sync_playwright() as p:
    browser = p.chromium.launch(channel=sys.argv[3] if len(sys.argv) > 3 else None)
    teacher = new_page(browser)
    # The demo keeps its data in one browser, so both people share it
    student = teacher if MODE == 'demo' else new_page(browser)

    def switch(page, who):
        if MODE == 'demo':
            sign_in(page, who)

    # Without a session: the demo opens as a student, the real app asks to sign in
    teacher.goto(URL)
    teacher.wait_for_selector('#stats .counter' if MODE == 'demo' else '#auth')

    # Teacher: course (with markup in the title, which must stay text), quiz, assignment, file
    sign_in(teacher, 'teacher')
    teacher.goto(f'{URL}courses.html')
    teacher.click('#new-course')
    teacher.fill('[name=course_code]', 'GT101')
    teacher.fill('[name=title]', 'Graph <b>Theory</b>')
    teacher.click('#course-form [type=submit]')
    teacher.wait_for_selector('#new-quiz')
    assert teacher.inner_text('#modal-course-title') == 'Graph <b>Theory</b>'
    course = teacher.url

    teacher.click('#new-quiz')
    teacher.fill('#quiz-form [name=title]', 'Trees')
    teacher.fill('[data-q=text]', 'A tree with 5 nodes has how many edges?')
    for key, text in {'A': '3', 'B': '4', 'C': '5', 'D': '6'}.items():
        teacher.fill(f'[data-q={key}]', text)
    teacher.check('[data-q=right][value=B]')
    teacher.fill('[data-q=why]', 'Always one less than the nodes.')
    teacher.click('#quiz-form [type=submit]')
    teacher.wait_for_selector('.material-item:has-text("Trees")')

    teacher.click('#new-work')
    teacher.fill('#work-form [name=title]', 'Prove it')
    teacher.fill('[name=due_date]', '2049-01-01')
    teacher.click('#work-form [type=submit]')
    teacher.wait_for_selector('h4:has-text("Prove it")')

    teacher.set_input_files('#upload [type=file]', {'name': 'notes.txt', 'mimeType': 'text/plain', 'buffer': b'Trees'})
    teacher.click('#upload [type=submit]')
    teacher.wait_for_selector('.material-item:has-text("notes.txt")')

    # Student: join, hand in, download, take the quiz
    sign_in(student, 'student')
    student.goto(course)
    student.click('#enroll')
    student.fill('[name=content]', 'By induction.')
    student.click('[data-hand-in] [type=submit]')
    student.wait_for_selector('button:has-text("Hand in again")')
    with student.expect_download() as download:
        student.click('.material-item:has-text("notes.txt") a')
    assert open(download.value.path()).read() == 'Trees'
    student.click('.material-item:has-text("Trees") a[href^=quiz]')
    student.click('[data-key=B]')
    student.click('#next-question')
    expect(student.locator('#final-score')).to_have_text('100%')
    student.click('#review-answers')
    student.wait_for_selector('text=Always one less than the nodes.')
    student.wait_for_selector('#leaderboard:has-text("John Smith")')

    # Assistant: a demo answer, or a clear message when the server has no OpenAI key
    student.goto(f'{URL}index.html')
    student.fill('#ai-chat-input', 'Explain recursion')
    student.press('#ai-chat-input', 'Enter')
    expect(student.locator('.ai-message').last).to_contain_text(re.compile('calling itself|switched off'))

    # Profile: edit it, calculate a future GPA, download the transcript
    student.goto(f'{URL}profile.html')
    student.click('#edit-profile')
    student.fill('[name=major]', 'Mathematics')
    student.click('#profile-form [type=submit]')
    student.wait_for_selector('#headline:has-text("Mathematics")')
    student.click('#future button')
    expect(student.locator('#future-result')).to_contain_text('Your GPA would be')
    with student.expect_download() as download:
        student.click('[data-transcript]')
    assert 'GT101' in open(download.value.path()).read()

    # Teacher grades, student sees it
    switch(teacher, 'teacher')
    teacher.goto(course)
    teacher.reload()
    teacher.fill('[name=grade]', '18')
    teacher.click('[data-grade] [type=submit]')
    teacher.wait_for_selector('text=Grade saved')
    switch(student, 'student')
    student.goto(course)
    student.reload()
    student.wait_for_selector('.status:has-text("18 / 20")')

    assert not errors, errors
    print(f'{MODE}: full flow passed')
