"""Browser test: a teacher publishes, a student learns, the teacher grades.

Usage: python e2e/flow.py URL api|demo
"""
import sys

from playwright.sync_api import sync_playwright

URL, MODE = sys.argv[1], sys.argv[2]
errors = []


def new_page(browser):
    page = browser.new_context().new_page()
    page.set_default_timeout(10000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    return page


def sign_in(page, who):
    page.goto(URL)
    page.fill('[name=email]', f'{who}@demo.unimaster')
    page.fill('[name=password]', 'demo-password')
    page.click('#auth [type=submit]')
    page.wait_for_selector('h1:has-text("Hello")')


with sync_playwright() as p:
    browser = p.chromium.launch(channel=sys.argv[3] if len(sys.argv) > 3 else None)
    teacher = new_page(browser)
    # The demo keeps its data in one browser, so both people share it
    student = teacher if MODE == 'demo' else new_page(browser)

    def switch(page, who):
        if MODE == 'demo':
            page.click('#out')
            sign_in(page, who)

    # Teacher: course (with markup in the title, which must stay text), quiz, assignment
    sign_in(teacher, 'teacher')
    teacher.click('#new-course')
    teacher.fill('[name=course_code]', 'GT101')
    teacher.fill('[name=title]', 'Graph <b>Theory</b>')
    teacher.click('#course-form [type=submit]')
    teacher.wait_for_selector('#new-quiz')
    assert teacher.inner_text('h1') == 'Graph <b>Theory</b>'
    course = teacher.url

    teacher.click('#new-quiz')
    teacher.fill('#quiz-form [name=title]', 'Trees')
    teacher.fill('[data-q=text]', 'A tree with 5 nodes has how many edges?')
    for key, text in {'A': '3', 'B': '4', 'C': '5', 'D': '6'}.items():
        teacher.fill(f'[data-q={key}]', text)
    teacher.check('[data-q=right][value=B]')
    teacher.click('#quiz-form [type=submit]')
    teacher.wait_for_selector('b:has-text("Trees")')

    teacher.click('#new-work')
    teacher.fill('#work-form [name=title]', 'Prove it')
    teacher.fill('[name=due_date]', '2049-01-01')
    teacher.click('#work-form [type=submit]')
    teacher.wait_for_selector('h3:has-text("Prove it")')

    # Student: join, hand in, take the quiz
    if MODE == 'demo':
        switch(student, 'student')
    else:
        sign_in(student, 'student')
    student.goto(course)
    student.click('#enroll')
    student.fill('[name=content]', 'By induction.')
    student.click('[data-hand-in] [type=submit]')
    student.wait_for_selector('button:has-text("Hand in again")')
    student.click('.list .button')
    student.click('#start')
    student.click('[data-key=B]')
    student.click('#next')
    student.wait_for_selector('.hero h1:has-text("100%")')

    # Teacher grades, student sees it
    switch(teacher, 'teacher')
    teacher.goto(course)
    teacher.reload()
    teacher.fill('[name=grade]', '18')
    teacher.click('.work [type=submit]')
    teacher.wait_for_selector('#toast.on')
    switch(student, 'student')
    student.goto(course)
    student.reload()
    student.wait_for_selector('.grade:has-text("18 / 20")')

    assert not errors, errors
    print(f'{MODE}: full flow passed')
